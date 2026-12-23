import Link from "next/link";
import { ProductLink, useRestore } from "./routes";
import { Picker } from "./picker";
import { comparable, Comparison, Delta, StatementView } from "./statement";
import { ChartDetail, type Slice } from "./chart-detail";
import ReportSkeleton from "./report-skeleton";
import { OperationDetails } from "./source-document";
import { useSearchParams, usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronRight, X } from "lucide-react";
import type { components } from "../api/schema";
import { api } from "../api/client";
type Profit = components["schemas"]["Profit"];
import { ProductData, type Product } from "./product-data";
import { money, Operations, Trend, useBridgeChart } from "./analytics";
const margin = (n: string | null) =>
  n === null ? "—" : n.replace(".", ",") + "%";
const date = (v: string) =>
  new Date(v + "T00:00:00").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
import { PeriodFields, type Range } from "./period";
export function initial(demo: boolean, params = location.search) {
  const q = new URLSearchParams(params);
  if (q.has("from") || q.has("to"))
    return { from: q.get("from") || "", to: q.get("to") || "" };
  return demo ? { from: "2025-12-01", to: "2025-12-07" } : { from: "", to: "" };
}
export default function Overview({
  owner,
  product,
  purchases = false,
  demo,
  inspect,
  finance,
}: {
  owner: string;
  product?: Product;
  purchases?: boolean;
  demo: boolean;
  inspect?: (
    expense: string,
    metric?: string,
    start?: string,
    end?: string,
  ) => void;
  finance: boolean;
}) {
  const params = useSearchParams().toString();
  const path = usePathname();
  const [threshold, limit] = useState(() =>
    Math.max(0, Number(new URLSearchParams(params).get("minMargin")) || 0),
  );
  const [version, reopen] = useState(0);
  const [range, set] = useState(() => initial(demo, params));
  const [channel, selectChannel] = useState(() =>
    product
      ? (new URLSearchParams(params).get("source") ??
        new URLSearchParams(params).get("channel") ??
        "")
      : "",
  );
  const [financialMarket, setFinancialMarket] = useState(
    () => new URLSearchParams(params).get("scopeMarket") || "",
  );
  const market = finance
    ? financialMarket
    : product
      ? channel
      : path.endsWith("/ozon")
        ? "Ozon"
        : path.endsWith("/wb")
          ? "WB"
          : "";
  const [skus, filter] = useState(() =>
    new URLSearchParams(params)
      .getAll("sku")
      .filter((s) => !product || product.articles.some((a) => a.sku === s)),
  );
  const [draft, edit] = useState(skus);
  const [line, openLine] = useState("");
  const [page, go] = useState(
    () => Number(new URLSearchParams(params).get("reportPage")) || 1,
  );
  const chart = useBridgeChart(owner);
  function navigate(m: string) {
    selectChannel(m);
    go(1);
    refresh();
  }
  function marketURL(m: string) {
    const q = new URLSearchParams(params);
    q.delete("reportPage");
    return (m ? "/analytics/marketplaces/" + m.toLowerCase() : "/") + "?" + q;
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [attempt, retry] = useState(0);
  const [report, show] = useState<Profit | null>(null);
  const [error, fail] = useState(false);
  function refresh() {
    show(null);
    fail(false);
    retry((n) => n + 1);
  }
  function apply(r: Range, selected = draft) {
    filter(selected);
    go(1);
    set(r);
    refresh();
    dialog.current?.close();
  }
  useEffect(() => {
    const url = new URL(location.href);
    if (threshold) url.searchParams.set("minMargin", String(threshold));
    else url.searchParams.delete("minMargin");
    if (page > 1) url.searchParams.set("reportPage", String(page));
    else url.searchParams.delete("reportPage");
    url.searchParams.delete("market");
    if (product) url.searchParams.set("source", market);
    else url.searchParams.delete("source");
    url.searchParams.delete("sku");
    skus.forEach((v) => url.searchParams.append("sku", v));
    for (const [k, v] of Object.entries(range)) url.searchParams.set(k, v);
    history.replaceState(null, "", url);
    const controller = new AbortController();
    void api
      .GET("/api/v1/reports/profit/", {
        params: {
          query: {
            compare: true,
            from: range.from || undefined,
            to: range.to || undefined,
            market: market || undefined,
            product: product?.public_id,
            sku: skus,
            page,
          },
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          if (data) show(data);
          else fail(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [range, market, attempt, skus, page, threshold, product]);
  useRestore(!!report);
  const costs = Object.entries(report?.costs ?? {}).sort(
    (a, b) => Number(b[1]) - Number(a[1]),
  );
  const [detail, showDetail] = useState<Slice | null>(null);
  const [active, highlight] = useState<number | null>(null);
  const scope = useMemo(
    () => ({
      start: range.from || undefined,
      end: range.to || undefined,
      sku: skus,
      line__document__cabinet__market: market || undefined,
      line__variant__product__public_id: product?.public_id,
    }),
    [range, skus, market, product],
  );
  const slices: Slice[] = report
    ? [
        { name: "Выручка", metric: "revenue", value: report.revenue },
        { name: "Себестоимость", metric: "cogs", value: report.cogs },
        ...costs.map(([name, value]) => ({
          name,
          value,
          expense: name,
          metric: "expense" as const,
        })),
        { name: "Прибыль", metric: "profit", value: report.profit },
      ]
    : [];
  const interact = (index: number) => ({
    "data-active": active === index,
    onMouseEnter: () => highlight(index),
    onMouseLeave: () => highlight(null),
    onFocus: () => highlight(index),
    onBlur: () => highlight(null),
    onClick: () => {
      highlight(null);
      showDetail(slices[index]);
    },
  });
  const stockLabel = range.to
    ? "Остатки на " +
      range.to.split("-").reverse().join(".") +
      (market ? " · все склады" : "")
    : product
      ? "Остатки на конец периода"
      : market
        ? "Остатки · все склады"
        : "Остатки";
  const period =
    range.from && range.to
      ? date(range.from) + " — " + date(range.to)
      : range.from
        ? "С " + date(range.from)
        : range.to
          ? "До " + date(range.to)
          : "Весь период";
  return (
    <>
      <header>
        <h1>
          {product
            ? product.name
            : finance
              ? "Финансы"
              : market || "Обзор бизнеса"}
        </h1>
        <button
          className="calendar"
          onClick={() => {
            reopen((v) => v + 1);
            edit(skus);
            dialog.current?.showModal();
          }}
        >
          <CalendarDays size={19} />
          {period} · Фильтры
        </button>
      </header>
      {finance && (
        <div className="filters">
          {market ? (
            <button
              onClick={() => {
                const u = new URL(location.href);
                u.searchParams.delete("scopeMarket");
                history.replaceState(null, "", u);
                setFinancialMarket("");
                refresh();
              }}
            >
              {market} ×
            </button>
          ) : (
            <small>Все площадки</small>
          )}
        </div>
      )}
      <dialog ref={dialog} aria-label="Фильтры" className="panel">
        <div className="row">
          <h2>Фильтры</h2>
          <button aria-label="Закрыть" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <form
          key={version}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            limit(Number(f.get("minMargin")));
            apply({ from: String(f.get("from")), to: String(f.get("to")) });
          }}
        >
          <PeriodFields initial={range} demo={demo} />
          <label>
            Красная зона для маржи ниже, %
            <input
              name="minMargin"
              type="number"
              step="0.01"
              min="0"
              max="100"
              defaultValue={threshold}
            />
          </label>
          <Picker
            multi
            value={draft}
            onChange={edit}
            options={product?.articles.map((a) => ({
              code: a.sku,
              title: [
                product.name,
                ...a.listings.map((l) => l.external_id),
              ].join(" · "),
            }))}
          />
          <button className="primary">Применить</button>
          <button
            type="button"
            onClick={() => {
              limit(0);
              apply({ from: "", to: "" }, []);
            }}
          >
            Сбросить все
          </button>
        </form>
      </dialog>
      <div className="filters">
        {product ? (
          <div className="channels marketSwitch">
            {["", "Ozon", "WB"].map((m) => (
              <button
                key={m}
                aria-pressed={market === m}
                onClick={() => navigate(m)}
              >
                {m || "Все площадки"}
              </button>
            ))}
          </div>
        ) : (
          !finance &&
          market && (
            <>
              <Link href={marketURL("")}>← Все площадки</Link>
              <Link href={marketURL(market === "WB" ? "Ozon" : "WB")}>
                {market === "WB" ? "Ozon" : "WB"} →
              </Link>
            </>
          )
        )}
        {threshold > 0 && (
          <button onClick={() => limit(0)}>
            Маржа ниже {threshold}% <X size={14} />
          </button>
        )}
        {skus.map((s) => (
          <button
            key={s}
            onClick={() =>
              apply(
                range,
                skus.filter((v) => v !== s),
              )
            }
          >
            {s} <X size={14} />
          </button>
        ))}
      </div>
      {error ? (
        <div role="alert">
          Не удалось загрузить отчёт.{" "}
          <button onClick={refresh}>Повторить</button>
        </div>
      ) : !report ? (
        <ReportSkeleton
          owner={owner}
          market={market}
          chart={chart}
          product={!!product}
          finance={finance}
          stockLabel={stockLabel}
          {...range}
        />
      ) : (
        <>
          {finance ? (
            !report.operation_count &&
            !report.statement?.rows.some((r) => r.previous !== null) ? (
              <section className="panel">
                <h2>Прибыли и убытки</h2>
                <p>За выбранный период операций нет.</p>
                <button
                  className="textAction"
                  onClick={() => {
                    edit(skus);
                    reopen((v) => v + 1);
                    dialog.current?.showModal();
                  }}
                >
                  Изменить период
                </button>
              </section>
            ) : (
              report.statement && (
                <StatementView
                  data={report.statement}
                  scope={scope}
                  inspect={inspect}
                  threshold={threshold}
                  period={period}
                />
              )
            )
          ) : (
            <>
              {report.statement && <Comparison data={report.statement} />}
              <div className="metrics">
                {[
                  ["Прибыль", money(report.profit)],
                  ["Выручка", money(report.revenue)],
                  ["Маржа", margin(report.margin)],
                  [stockLabel, money(report.stock)],
                ].map(([label, value], index) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong
                      className={
                        value.startsWith("-") ||
                        (label === "Маржа" &&
                          report.margin !== null &&
                          Number(report.margin) < threshold)
                          ? "negative"
                          : ""
                      }
                    >
                      {value}
                    </strong>
                    {comparable(report.statement) && (
                      <small>
                        {index === 3 ? (
                          "Стоимость запасов"
                        ) : (
                          <Delta
                            row={report.statement?.rows.find(
                              (r) =>
                                r.code ===
                                ["profit", "revenue", "margin"][index],
                            )}
                          />
                        )}
                      </small>
                    )}
                  </div>
                ))}
              </div>
              {!report.operation_count && (
                <p role="status">
                  За этот период нет продаж, возвратов и расходов. Остатки
                  указаны на конец периода.
                </p>
              )}

              <Trend
                inspect={(day, metric) => {
                  const bucket = report.trend.find((b) => b.start === day);
                  showDetail({
                    until: bucket?.end,
                    day,
                    metric,
                    name: metric === "profit" ? "Прибыль" : "Выручка",
                    value: day
                      ? ((bucket ?? report.daily[day])?.[metric] ?? "0")
                      : report[metric],
                  });
                }}
                report={report}
                from={range.from}
                to={range.to}
                owner={owner}
              />
              <div className="gridView">
                <section className="panel graph">
                  <h2 className="row">Формирование прибыли {chart.menu}</h2>
                  {chart.mode === "Каскад" ? (
                    <Waterfall
                      interact={interact}
                      data={report}
                      costs={costs}
                    />
                  ) : (
                    <Breakdown
                      interact={interact}
                      active={active}
                      report={report}
                      costs={costs}
                      bars={chart.mode === "Столбцы"}
                    />
                  )}
                </section>
                <section className="panel">
                  <h2 className="row">
                    Расходы{" "}
                    <b
                      className={Number(report.expenses) < 0 ? "negative" : ""}
                    >
                      {money(report.expenses)}
                    </b>
                  </h2>
                  {costs.length
                    ? costs.map(([name, value], i) => (
                        <button
                          type="button"
                          className="line costLink"
                          key={name}
                          {...interact(i + 2)}
                        >
                          {name} ↗
                          <span className={Number(value) < 0 ? "negative" : ""}>
                            {money(value)}
                          </span>
                        </button>
                      ))
                    : "Нет расходов"}
                </section>
                <section className="panel">
                  {market ? (
                    <>
                      <h2>Показатели площадки</h2>
                      <div className="line">
                        Себестоимость
                        <span
                          className={Number(report.cogs) < 0 ? "negative" : ""}
                        >
                          {money(report.cogs)}
                        </span>
                      </div>
                      <div className="line">
                        Артикулов<span>{Object.keys(report.sku).length}</span>
                      </div>
                      <div className="line">
                        Операций<span>{report.operation_count}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <h2>Прибыль по площадкам</h2>
                      {Object.entries(report.markets).map(([m, v]) => (
                        <Link
                          key={m}
                          className="line"
                          href={marketURL(m === "Ozon" || m === "WB" ? m : "")}
                          onClick={(e) => {
                            if (product) {
                              e.preventDefault();
                              navigate(m);
                            }
                          }}
                        >
                          <i className={m === "WB" ? "wb" : "ozon"}>
                            {m === "WB" ? "WB" : "OZON"}
                          </i>
                          {m === "null" ? "Без площадки" : m}
                          <span
                            className={Number(v.profit) < 0 ? "negative" : ""}
                          >
                            {money(v.profit)}
                          </span>
                          <ChevronRight size={17} />
                        </Link>
                      ))}
                      {!Object.keys(report.markets).length && "Нет продаж"}
                    </>
                  )}
                </section>
              </div>
            </>
          )}
          {product && (
            <ProductData
              product={product}
              range={range}
              skus={skus}
              purchases={purchases}
            />
          )}
          {report.operation_count > 0 && (
            <section className="panel products">
              <h2>
                {product
                  ? "Результаты по площадкам"
                  : finance
                    ? "Финансы по артикулам"
                    : "Эффективность товаров"}
              </h2>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        product ? "Площадка" : finance ? "SKU" : "Товар",
                        "Выручка",
                        "Себестоимость",
                        "Расходы",
                        "Прибыль",
                        "Маржа",
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(product || finance
                      ? Object.entries(
                          product ? report.markets : report.sku,
                        ).map(([name, v]) => ({ ...v, name, id: "" }))
                      : report.product_rows
                    )
                      .sort((a, b) => Number(b.profit) - Number(a.profit))
                      .map((v) => (
                        <tr key={v.id || v.name}>
                          <td>
                            {v.id ? (
                              <ProductLink id={v.id} className="productLink">
                                {" "}
                                {v.name}
                                <ChevronRight size={14} />
                              </ProductLink>
                            ) : v.name === "null" ? (
                              "Без площадки"
                            ) : (
                              v.name
                            )}
                          </td>
                          {[v.revenue, v.cogs, v.expenses, v.profit].map(
                            (n, i) => (
                              <td
                                data-label={
                                  [
                                    "Выручка",
                                    "Себестоимость",
                                    "Расходы",
                                    "Прибыль",
                                  ][i]
                                }
                                className={Number(n) < 0 ? "negative" : ""}
                                key={i}
                              >
                                {money(n)}
                              </td>
                            ),
                          )}
                          <td
                            data-label="Маржа"
                            className={
                              v.margin !== null && Number(v.margin) < threshold
                                ? "negative"
                                : ""
                            }
                          >
                            {margin(v.margin)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {report.operation_count > 0 && (
            <Operations
              report={report}
              page={page}
              onPage={go}
              inspect={openLine}
            />
          )}
          {detail && (
            <ChartDetail
              slice={detail}
              scope={scope}
              caption={[
                detail.day
                  ? date(detail.day) +
                    (detail.until ? " — " + date(detail.until) : "")
                  : period,
                market || "Все площадки",
                product?.name,
                skus.join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
              close={() => showDetail(null)}
            />
          )}
          {line && <OperationDetails line={line} close={() => openLine("")} />}
        </>
      )}
    </>
  );
}

type Interact = (index: number) => {
  "data-active": boolean;
  onClick: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
};
function Waterfall({
  interact,
  data,
  costs,
}: {
  interact: Interact;
  data: Profit;
  costs: [string, string][];
}) {
  // Step positions are chart coordinates only. All displayed totals come from the API.
  let cursor = Number(data.revenue);
  const steps = [
    { name: "Выручка", a: 0, b: cursor, amount: cursor, total: true },
    ...[["Себестоимость", data.cogs], ...costs].map(([name, n]) => {
      const a = cursor;
      cursor -= Number(n);
      return { name, a, b: cursor, amount: -Number(n), total: false };
    }),
    {
      name: "Прибыль",
      a: 0,
      b: Number(data.profit),
      amount: Number(data.profit),
      total: true,
    },
  ];
  const values = steps.flatMap((s) => [s.a, s.b]);
  const min = Math.min(...values),
    max = Math.max(...values),
    span = max - min || 1;
  const unit = Math.pow(10, Math.floor(Math.log10(span / 5)));
  const tick =
    ([1, 2, 2.5, 5, 10].find((n) => n * unit >= span / 7) ?? 10) * unit;
  const low = Math.floor(min / tick),
    high = Math.ceil(max / tick) || (low === 0 ? 1 : 0);
  const pos = (n: number) => (100 * (n / tick - low)) / (high - low) + "%";
  return (
    <>
      <div className="compactChart">
        {steps.map(({ name, a, b, total, amount }, i) => (
          <div className="chartAction" key={i}>
            <button type="button" aria-label={name} {...interact(i)} />
            <div className="row">
              {name}
              <strong className={amount < 0 ? "negative" : ""}>
                {money(amount || 0)}
              </strong>
            </div>
            <div className="track">
              <div
                className={
                  amount < 0 ? "bar loss" : total ? "bar total" : "bar"
                }
                style={{
                  left: pos(Math.min(a, b)),
                  width: (100 * Math.abs(a - b)) / tick / (high - low) + "%",
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="scroll plot">
        <div className="chart" style={{ minWidth: steps.length * 86 + 68 }}>
          <div className="axis">
            {Array.from({ length: high - low + 1 }, (_, i) => (
              <small key={i} style={{ bottom: pos((i + low) * tick) }}>
                {money((i + low) * tick)}
              </small>
            ))}
          </div>
          {steps.map(({ name, a, b, total, amount }, i) => (
            <div className="step chartAction" key={i}>
              <button type="button" aria-label={name} {...interact(i)} />
              <div
                className={
                  amount < 0 ? "bar loss" : total ? "bar total" : "bar"
                }
                style={{
                  bottom: pos(Math.min(a, b)),
                  height: (100 * Math.abs(a - b)) / tick / (high - low) + "%",
                }}
              >
                <strong className={amount < 0 ? "negative" : ""}>
                  {money(amount || 0)}
                </strong>
              </div>
              {i < steps.length - 1 && (
                <div className="connector" style={{ bottom: pos(b) }} />
              )}
              <small>{name}</small>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function Breakdown({
  interact,
  active,
  report,
  costs,
  bars,
}: {
  report: Profit;
  costs: [string, string][];
  bars: boolean;
  interact: Interact;
  active: number | null;
}) {
  const rows: [string, number][] = [
    ["Выручка", Number(report.revenue)],
    ["Себестоимость", -Number(report.cogs)],
    ...costs.map(([name, v]): [string, number] => [name, -Number(v)]),
    ["Прибыль", Number(report.profit)],
  ];
  const max = Math.max(1, ...rows.map(([, v]) => Math.abs(v)));
  return bars ? (
    <div className="breakBars">
      {rows.map(([name, v], i) => (
        <div className="chartAction" key={i}>
          <button type="button" aria-label={name} {...interact(i)} />
          <div className="row">
            <span>{name}</span>
            <strong className={v < 0 ? "negative" : ""}>{money(v || 0)}</strong>
          </div>
          <div className="track">
            <div
              className={v < 0 ? "bar loss" : "bar total"}
              style={{ width: (100 * Math.abs(v)) / max + "%" }}
            />
          </div>
        </div>
      ))}
    </div>
  ) : (
    <RevenueRing
      interact={interact}
      active={active}
      report={report}
      costs={costs}
    />
  );
}

const percent = new Intl.NumberFormat("ru-RU", {
  style: "percent",
  maximumFractionDigits: 2,
});
const palette = [
  "#f09285",
  "#c89cd7",
  "#8fbbda",
  "#e5a56a",
  "#81bcb5",
  "#cf7595",
];

function RevenueRing({
  interact,
  active,
  report,
  costs,
}: {
  interact: Interact;
  active: number | null;
  report: Profit;
  costs: [string, string][];
}) {
  const revenue = Number(report.revenue),
    profit = Number(report.profit);
  const expenseOnly = profit < 0 || revenue <= 0;
  const base = expenseOnly
    ? Number(report.cogs) + Number(report.expenses)
    : revenue;
  const title = expenseOnly ? "Затраты" : "Выручка";
  const items = [
    {
      index: 1,
      name: "Себестоимость",
      amount: Number(report.cogs),
      income: false,
      color: "#c66666",
    },
    ...costs.map(([name, v], i) => ({
      name,
      index: i + 2,
      amount: Number(v),
      income: false,
      color: palette[i % palette.length],
    })),
    ...(expenseOnly
      ? []
      : [
          {
            index: costs.length + 2,
            name: "Прибыль",
            amount: profit,
            income: true,
            color: "#efd09b",
          },
        ]),
  ].filter((item) => item.amount !== 0);
  if (base <= 0 || items.some((item) => item.amount < 0))
    return (
      <p role="status">
        {items.length
          ? "Для отрицательных долей выберите каскад или столбцы."
          : "Нет данных для диаграммы за этот период."}
      </p>
    );
  const selected = items.find((item) => item.index === active);
  return (
    <div className="ringWrap">
      <div className="ringLayout">
        <div
          className="ring liveRing"
          role="group"
          aria-label={title + " · " + money(base)}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {items.map(({ amount, index, color, name }, i) => {
              const offset =
                (items.slice(0, i).reduce((sum, item) => sum + item.amount, 0) /
                  base) *
                100;
              const length =
                i === items.length - 1 ? 100 - offset : (amount / base) * 100;
              const { onMouseEnter, onMouseLeave, onClick } = interact(index);
              return (
                <circle
                  key={index}
                  data-name={name}
                  data-active={active === index}
                  opacity={selected && selected.index !== index ? 0.4 : 1}
                  cx="50"
                  cy="50"
                  r="43"
                  pathLength="100"
                  fill="none"
                  stroke={color}
                  strokeWidth={active === index ? 14 : 13}
                  strokeDasharray={length + " " + (100 - length)}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 50 50)"
                  onMouseEnter={onMouseEnter}
                  onMouseLeave={onMouseLeave}
                  onClick={onClick}
                />
              );
            })}
          </svg>
          <div>
            {!expenseOnly && (
              <button
                className="ringCenter"
                aria-label="Выручка"
                {...interact(0)}
              />
            )}
            <small>{selected?.name ?? title}</small>
            <strong>
              {selected ? percent.format(selected.amount / base) : money(base)}
            </strong>
            {selected && <small>{money(selected.amount)}</small>}
          </div>
        </div>
        <div className="ringLegend">
          {items.map(({ name, amount, color, income, index }) => (
            <button type="button" key={index} {...interact(index)}>
              <span style={{ background: color }} />
              <span>
                {name}
                <small className={income ? "" : "negative"}>
                  {money(income ? amount : -amount)}
                </small>
              </span>
              <b>{percent.format(amount / base)}</b>
            </button>
          ))}
        </div>
      </div>
      {expenseOnly && (
        <p>
          Доли рассчитаны от затрат.{" "}
          <span className={profit < 0 ? "negative" : ""}>
            Результат {money(profit)}
          </span>
        </p>
      )}
    </div>
  );
}
