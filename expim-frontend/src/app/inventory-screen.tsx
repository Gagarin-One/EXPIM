import { useSearchParams } from "next/navigation";
import { ProductLink, useRestore } from "./routes";
import { Picker } from "./picker";
import Skeleton, { TableSkeleton, Metrics } from "./skeleton";
import { useEffect, useState } from "react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { api } from "../api/client";
import type { components } from "../api/schema";
import { money } from "./analytics";
import { Modal, collect, type Warehouse } from "./document-form";
import { StockAction, kinds, type Action } from "./stock-action";
import { Pages } from "./product-data";
import { PeriodFields } from "./period";
type S = components["schemas"];
type Row = S["Stock"] | S["LayerView"] | S["HoldView"] | S["Move"];
const tabs = {
  stock: "Остатки",
  lots: "Партии FIFO",
  holds: "Резервы",
  moves: "Движения",
};
type Tab = keyof typeof tabs;
const names: Record<string, string> = {
  receipt: "Поступление",
  sale: "Продажа",
  return: "Возврат",
  transfer: "Перемещение",
  reserve: "Резерв",
  release: "Снятие резерва",
  cancel: "Сторно",
};
const stamp = (v: string) =>
  new Date(v).toLocaleString("ru-RU", {
    timeZone: "Europe/Moscow",
    dateStyle: "short",
    timeStyle: "short",
  });
const empty = { sku: "", search: "", site: "", kind: "", from: "", to: "" };
function initial(params: string) {
  const q = new URLSearchParams(params);
  return {
    sku: q.get("stockSku") || "",
    search: q.get("stockSearch") || "",
    site: q.get("stockSite") || "",
    kind: q.get("movement") || "",
    from: q.get("start") || "",
    to: q.get("end") || "",
  };
}
export default function Inventory({ user }: { user: S["Identity"] }) {
  const params = useSearchParams().toString();
  const can = (p: string) => user.permissions.includes("access." + p);
  const financial = can("financial"),
    write = can("stock_write");
  const [tab, select] = useState<Tab>(() => {
    const key = new URLSearchParams(params).get("tab") || "";
    return Object.hasOwn(tabs, key) ? (key as Tab) : "stock";
  });
  const [filters, set] = useState(() => initial(params));
  const [page, go] = useState(
    () => Number(new URLSearchParams(params).get("stockPage")) || 1,
  );
  const [version, reload] = useState(0);
  const [sites, fill] = useState<Warehouse[]>([]);
  const [summary, count] = useState<S["StockSummary"] | null>(null);
  const [data, show] = useState<{ count: number; results: Row[] } | null>(null);
  const [error, fail] = useState(false);
  const [action, open] = useState<Action | null>(null);
  const [notice, notify] = useState("");
  const [editing, edit] = useState(false);
  const { site, search, sku, kind, from, to } = filters;
  function change(t = tab, f = filters, n = 1) {
    notify("");
    edit(false);
    select(t);
    set(f);
    go(n);
    show(null);
    count(null);
    fail(false);
    reload((v) => v + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const url = new URL(location.href);
    for (const [k, v] of Object.entries({
      tab,
      stockPage: page > 1 ? String(page) : "",
      stockSite: site,
      stockSearch: search,
      stockSku: sku,
      movement: kind,
      start: from,
      end: to,
    })) {
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    }
    history.replaceState(null, "", url);
    async function load() {
      const query = {
        page,
        search,
        sku: sku || undefined,
        warehouse: site || undefined,
      };
      const filter = { search, warehouse__public_id: site || undefined };
      const [rows, totals, places] = await Promise.all([
        tab === "stock"
          ? api.GET("/api/v1/inventory/", {
              params: {
                query: { ...filter, page, variant__sku: sku || undefined },
              },
              signal,
            })
          : tab === "lots"
            ? api.GET("/api/v1/inventory/lots/", { params: { query }, signal })
            : tab === "holds"
              ? api.GET("/api/v1/inventory/holds/", {
                  params: { query },
                  signal,
                })
              : api.GET("/api/v1/inventory/movements/", {
                  params: {
                    query: {
                      ...filter,
                      line__variant__sku: sku || undefined,
                      page,
                      kind: kind || undefined,
                      start: from ? from + "T00:00:00+03:00" : undefined,
                      end: to ? to + "T23:59:59.999999+03:00" : undefined,
                    },
                  },
                  signal,
                }),
        api.GET("/api/v1/inventory/summary/", {
          params: { query: { ...filter, article: sku ? [sku] : undefined } },
          signal,
        }),
        collect<Warehouse>(signal, (p) =>
          api.GET("/api/v1/warehouses/", {
            params: { query: { page: p, page_size: 100 } },
            signal,
          }),
        ),
      ]);
      if (!rows.data || !totals.data) throw Error();
      if (!signal.aborted) {
        show(rows.data);
        count(totals.data);
        fill(places);
      }
    }
    void load().catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [tab, page, version, search, sku, site, kind, from, to]);
  const labels =
    tab === "stock"
      ? [
          "Остаток",
          "Резерв",
          "Доступно",
          ...(financial ? ["Стоимость"] : []),
          ...(write ? ["Действия"] : []),
        ]
      : tab === "lots"
        ? [
            "Закупка",
            "На складе с",
            "Поступило",
            "Осталось",
            ...(financial ? ["Цена за шт."] : []),
          ]
        : tab === "holds"
          ? ["Создан", "Было", "В резерве", ...(write ? ["Действия"] : [])]
          : ["Дата · МСК", "Операция", "Движение", "Резерв"];
  function cells(r: Row) {
    if ("available" in r)
      return [
        r.quantity,
        r.reserved,
        r.available,
        ...(financial ? [money(r.value)] : []),
        ...(write
          ? [
              <div className="stockButtons" key="stock">
                <button
                  disabled={!r.available}
                  onClick={() => open({ kind: "reserve", row: r })}
                >
                  В резерв
                </button>
                <button
                  disabled={r.quantity <= r.reserved}
                  onClick={() => open({ kind: "move", row: r })}
                >
                  Переместить
                </button>
              </div>,
            ]
          : []),
      ];
    if ("delta" in r)
      return [
        stamp(r.at),
        names[r.kind] || r.kind,
        signed(r.delta),
        signed(r.reserved ?? 0),
      ];
    if ("arrived" in r)
      return [
        stamp(r.received),
        stamp(r.arrived),
        r.quantity,
        r.remaining,
        ...(financial
          ? [
              r.unit_cost
                ? Number(r.unit_cost).toLocaleString("ru-RU", {
                    maximumFractionDigits: 6,
                  }) + " ₽"
                : "—",
            ]
          : []),
      ];
    return [
      stamp(r.at),
      r.quantity,
      r.remaining,
      ...(write
        ? [
            <div className="stockButtons" key="holds">
              <button onClick={() => open({ kind: "release", row: r })}>
                Снять
              </button>
              {can("sales") && (
                <button onClick={() => open({ kind: "sell", row: r })}>
                  Продать
                </button>
              )}
            </div>,
          ]
        : []),
    ];
  }
  const signed = (n: number) => (
    <span className={n < 0 ? "negative" : ""}>
      {n > 0 ? "+" + n : n || "—"}
    </span>
  );
  useRestore(!!data);
  const sourceDate = new URLSearchParams(params).get("asOf");
  const active = [
    sku && "SKU " + sku,
    search,
    sites.find((s) => s.public_id === site)?.code,
    ...(tab === "moves"
      ? [names[kind], from && "с " + from, to && "по " + to]
      : []),
  ].filter(Boolean);
  return (
    <>
      <header>
        <div>
          <h1>Остатки на текущий момент</h1>
          {sourceDate && (
            <button
              className="textAction"
              onClick={() =>
                change("moves", {
                  ...filters,
                  from: sourceDate,
                  to: sourceDate,
                  kind: "",
                })
              }
            >
              Движения за {sourceDate.split("-").reverse().join(".")} ↗
            </button>
          )}
          {!sku && new URLSearchParams(params).has("allArticles") && (
            <small>
              Показаны все SKU. На складе можно выбрать один артикул.
            </small>
          )}
        </div>
        {can("catalog_write") && (
          <button className="calendar" onClick={() => open({ kind: "site" })}>
            <Plus size={16} />
            Новый склад
          </button>
        )}
      </header>
      {!summary && !error && (
        <Skeleton shape="metrics">
          <Metrics
            labels={[
              "На складах",
              "В резерве",
              "Доступно",
              ...(financial ? ["Стоимость"] : []),
            ]}
          />
        </Skeleton>
      )}
      {summary && (
        <div className="metrics">
          {[
            ["На складах", summary.quantity],
            ["В резерве", summary.reserved],
            ["Доступно", summary.available],
            ...(financial && summary.value != null
              ? [["Стоимость", money(summary.value)]]
              : []),
          ].map(([label, v]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      )}
      <section className="panel">
        <div className="stockHead">
          <div className="filters channels">
            {(Object.keys(tabs) as Tab[]).map((k) => (
              <button
                key={k}
                aria-pressed={tab === k}
                onClick={() => change(k)}
              >
                {tabs[k]}
              </button>
            ))}
          </div>
          <button className="calendar" onClick={() => edit(true)}>
            <SlidersHorizontal size={17} />
            Фильтры
          </button>
        </div>
        {active.length > 0 && (
          <div className="filters registerFilters">
            {active.join(" · ")}
            <button onClick={() => change(tab, empty)}>Сбросить</button>
          </div>
        )}
        {tab === "moves" && (
          <p>
            <small>
              Период и тип операции ограничивают журнал. Верхние показатели
              отражают текущие остатки.
            </small>
          </p>
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        {error ? (
          <div role="alert">
            Не удалось загрузить данные склада
            <button onClick={() => change(tab, empty)}>
              Сбросить и повторить
            </button>
          </div>
        ) : !data ? (
          <TableSkeleton
            headers={["Товар · SKU", "Склад", ...labels]}
            warehouse
            rows={tab === "stock" ? 2 : 3}
          />
        ) : !data.count ? (
          <p className="notice">
            {tab === "holds"
              ? "Активных резервов нет"
              : "По этим условиям записей нет"}
          </p>
        ) : (
          <>
            <div className="scroll">
              <table className="operations warehouseTable">
                <thead>
                  <tr>
                    {["Товар · SKU", "Склад", ...labels].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((r) => (
                    <tr
                      key={
                        "variant" in r && "available" in r
                          ? r.variant + r.warehouse
                          : r.public_id
                      }
                    >
                      <td>
                        <ProductLink id={r.product_id} sku={r.sku}>
                          {r.product_name}
                        </ProductLink>
                        <small>SKU {r.sku}</small>
                      </td>
                      <td data-label="Склад">
                        {r.warehouse_code}
                        {"available" in r && (
                          <small>{kinds[r.kind as keyof typeof kinds]}</small>
                        )}
                      </td>
                      {cells(r).map((v, i) => (
                        <td data-label={labels[i]} key={i}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pages
              page={page}
              count={data.count}
              go={(n) => change(tab, filters, n)}
            />
          </>
        )}
      </section>
      {editing && (
        <Modal title="Фильтры склада" close={() => edit(false)}>
          <form
            className="entryFields"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const value = (n: string) => String(f.get(n) || "").trim();
              change(tab, {
                ...filters,
                site: value("site"),
                search: value("search"),
                sku: value("sku"),
                ...(tab === "moves"
                  ? {
                      from: value("from"),
                      to: value("to"),
                      kind: value("kind"),
                    }
                  : {}),
              });
            }}
          >
            <label>
              Поиск товара
              <input
                type="search"
                name="search"
                placeholder="Название или SKU"
                defaultValue={search}
              />
            </label>
            <Picker initial={sku ? [sku] : []} />
            <Picker
              label="Склад"
              all="Все склады"
              name="site"
              initial={site ? [site] : []}
              options={sites.map((w) => ({
                code: w.code,
                title: "",
                value: w.public_id,
              }))}
            />
            {tab === "moves" && (
              <>
                <label>
                  Операция
                  <select name="kind" defaultValue={kind}>
                    <option value="">Все операции</option>
                    {Object.entries(names).map(([v, n]) => (
                      <option key={v} value={v}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <PeriodFields initial={filters} demo={user.demo} />
              </>
            )}
            <button className="primary">Применить</button>
            <button type="button" onClick={() => change(tab, empty)}>
              Сбросить все
            </button>
          </form>
        </Modal>
      )}
      {action && (
        <StockAction
          action={action}
          sites={sites}
          demo={user.demo}
          close={() => open(null)}
          saved={(msg) => {
            open(null);
            change(action.kind === "reserve" ? "holds" : tab);
            notify(msg);
          }}
        />
      )}
    </>
  );
}
