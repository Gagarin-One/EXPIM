import { useSearchParams } from "next/navigation";
import { ProductLink, useRestore } from "./routes";
import { Picker } from "./picker";
import { TableSkeleton } from "./skeleton";
import { useEffect, useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { api } from "../api/client";
import type { components } from "../api/schema";
import { PeriodFields, type Range } from "./period";
import { Pages } from "./product-data";
import { money } from "./analytics";
import {
  DocumentForm,
  Modal,
  collect,
  type Doc,
  type Warehouse,
} from "./document-form";
type S = components["schemas"];
import { stamp, price } from "./document-format";
import { Fifo } from "./source-document";
type Filters = Range & {
  market: string;
  warehouse: string;
  sku: string[];
  search: string;
};
const empty = {
  sku: [],
  market: "",
  warehouse: "",
  search: "",
  from: "",
  to: "",
};
function initial(sale: boolean, params: string): Filters {
  const q = new URLSearchParams(params);
  return {
    from: q.get("from") || "",
    to: q.get("to") || "",
    market: sale ? q.get("saleMarket") || "" : "",
    warehouse: q.get("site") || "",
    sku: q.getAll("docSku"),
    search: q.get("term") || "",
  };
}
export default function Documents({
  sale,
  user,
}: {
  sale: boolean;
  user: S["Identity"];
}) {
  const params = useSearchParams().toString();
  const [filters, set] = useState(() => initial(sale, params));
  const [page, go] = useState(
    () => Number(new URLSearchParams(params).get("docsPage")) || 1,
  );
  const [version, reload] = useState(0);
  const [dialog, open] = useState<"new" | "filters" | null>(null);
  const [line, inspect] = useState<S["LineView"] | null>(null);
  const [sites, fill] = useState<Warehouse[] | null>(null);
  const [list, show] = useState<{ count: number; results: Doc[] } | null>(null);
  const [error, fail] = useState(false);
  const [notice, notify] = useState("");
  const fifo = sale && user.permissions.includes("access.financial");
  useEffect(() => {
    const c = new AbortController();
    void collect<Warehouse>(c.signal, (page) =>
      api.GET("/api/v1/warehouses/", {
        params: { query: { page, page_size: 100 } },
        signal: c.signal,
      }),
    )
      .then((rows) => {
        if (!c.signal.aborted) fill(rows);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [version]);
  useEffect(() => {
    const c = new AbortController();
    const { from, to, market, warehouse, search, sku } = filters;
    const q = new URL(location.href);
    for (const [k, v] of Object.entries({
      from,
      to,
      saleMarket: market,
      site: warehouse,
      term: search,
      docsPage: page > 1 ? String(page) : "",
    })) {
      if (v) q.searchParams.set(k, v);
      else q.searchParams.delete(k);
    }
    q.searchParams.delete("docSku");
    sku.forEach((v) => q.searchParams.append("docSku", v));
    history.replaceState(null, "", q);
    const query = {
      page,
      start: from ? from + "T00:00:00+03:00" : undefined,
      end: to ? to + "T23:59:59.999999+03:00" : undefined,
      market: market || undefined,
      warehouse: warehouse || undefined,
      search: search || undefined,
      article: sku,
    };
    void api
      .GET(sale ? "/api/v1/sales/" : "/api/v1/receipts/", {
        params: { query },
        signal: c.signal,
      })
      .then(({ data }) => {
        if (!c.signal.aborted) {
          if (data) show(data);
          else fail(true);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [filters, page, sale, version]);
  function apply(f: Filters, n = 1) {
    open(null);
    show(null);
    fail(false);
    notify("");
    go(n);
    set(f);
    reload((v) => v + 1);
  }
  function save(doc: Doc, day: string) {
    const outside = !!(
      (filters.from && day < filters.from) ||
      (filters.to && day > filters.to)
    );
    apply({
      ...empty,
      from: outside ? day : filters.from,
      to: outside ? day : filters.to,
    });
    notify(
      (sale ? "Продажа проведена" : "Поступление проведено") +
        " · " +
        doc.lines[0].sku +
        " · " +
        money(doc.lines[0].amount) +
        (outside ? " · Показан день операции" : ""),
    );
  }
  const dateLabel = (v: string) => v.split("-").reverse().join(".");
  const label =
    [
      filters.from ? "с " + dateLabel(filters.from) : "",
      filters.to ? "по " + dateLabel(filters.to) : "",
    ]
      .filter(Boolean)
      .join(" ") || "Весь период";
  useRestore(!!list);
  const headers = [
    "Дата · МСК",
    "Товар · SKU",
    sale ? "Площадка" : "Поставщик",
    "Склад",
    "Кол-во",
    "Цена",
    "Сумма",
    ...(fifo ? ["Партии"] : []),
  ];
  return (
    <>
      <header>
        <h1>{sale ? "Продажи" : "Поступления"}</h1>
        <button
          className="primary createDoc"
          disabled={!sites}
          onClick={() => open("new")}
        >
          <Plus size={18} />
          {sale ? "Новая продажа" : "Новое поступление"}
        </button>
      </header>
      <section className="panel">
        <div className="filters registerFilters">
          <button onClick={() => open("filters")}>
            <CalendarDays size={16} />
            Фильтры · {label}
          </button>
          {filters.sku.length > 0 && <span>SKU {filters.sku.join(", ")}</span>}
          {filters.search && <span>{filters.search}</span>}
          {filters.market && <span>{filters.market}</span>}
          {filters.warehouse && (
            <span>
              {sites?.find((w) => w.public_id === filters.warehouse)?.code}
            </span>
          )}
          {Object.values(filters).some((v) => v.length > 0) && (
            <button onClick={() => apply(empty)}>Сбросить</button>
          )}
          <small>
            Документов ·{" "}
            {list ? (
              list.count
            ) : (
              <span className="skCount" aria-label="Загрузка" />
            )}
          </small>
        </div>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {error ? (
          <div role="alert">
            Не удалось загрузить данные
            <button onClick={() => apply(filters)}>Повторить</button>
          </div>
        ) : !list ? (
          <TableSkeleton headers={headers} />
        ) : !list.results.length ? (
          "Нет документов по выбранным условиям"
        ) : (
          <>
            <div className="scroll">
              <table className="operations">
                <thead>
                  <tr>
                    {headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.results.flatMap((doc) =>
                    doc.lines.map((l) => (
                      <tr key={l.public_id}>
                        <td>{stamp(doc.effective_at)}</td>
                        <td data-label={headers[1]}>
                          <ProductLink id={l.product_id} sku={l.sku}>
                            {l.product_name} · {l.sku}
                          </ProductLink>
                        </td>
                        <td data-label={headers[2]}>
                          {sale
                            ? doc.market + " · " + l.external_id
                            : doc.supplier_name || "—"}
                        </td>
                        <td data-label="Склад">{l.warehouse_code}</td>
                        <td data-label="Кол-во">{l.quantity}</td>
                        <td data-label="Цена">
                          {l.unit_price ? price(l.unit_price) : "—"}
                        </td>
                        <td data-label="Сумма">
                          <b>{money(l.amount)}</b>
                        </td>
                        {fifo && (
                          <td data-label="Партии">
                            <button
                              className="productLink"
                              onClick={() => inspect(l)}
                            >
                              FIFO
                            </button>
                          </td>
                        )}
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
            <Pages
              page={page}
              count={list.count}
              go={(n) => apply(filters, n)}
            />
          </>
        )}
      </section>
      {dialog === "filters" && (
        <Modal title="Фильтры" close={() => open(null)}>
          <form
            className="entryFields"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const val = (k: string) => String(f.get(k) || "").trim();
              apply({
                from: val("from"),
                to: val("to"),
                search: val("term"),
                sku: f.getAll("sku").map(String),
                warehouse: val("warehouse"),
                market: val("market"),
              });
            }}
          >
            <PeriodFields initial={filters} demo={user.demo} />
            <label>
              Поиск
              <input
                type="search"
                name="term"
                placeholder="Товар, SKU, ID карточки или поставщик"
                defaultValue={filters.search}
              />
            </label>
            <Picker multi initial={filters.sku} />
            <Picker
              label="Склад"
              all="Все склады"
              name="warehouse"
              initial={filters.warehouse ? [filters.warehouse] : []}
              options={(sites ?? []).map((w) => ({
                code: w.code,
                title: "",
                value: w.public_id,
              }))}
            />
            {sale && (
              <label>
                Площадка
                <select name="market" defaultValue={filters.market}>
                  <option value="">Все площадки</option>
                  <option>Ozon</option>
                  <option>WB</option>
                </select>
              </label>
            )}
            <button className="primary">Применить</button>
            <button type="button" onClick={() => apply(empty)}>
              Сбросить все
            </button>
          </form>
        </Modal>
      )}
      {dialog === "new" && sites && (
        <DocumentForm
          demo={user.demo}
          sale={sale}
          sites={sites}
          save={save}
          close={() => open(null)}
        />
      )}
      {line && <Fifo line={line} close={() => inspect(null)} />}
    </>
  );
}
