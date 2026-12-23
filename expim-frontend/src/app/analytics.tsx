import { useState, useEffect, useRef } from "react";
import type { components } from "../api/schema";

type Profit = components["schemas"]["Profit"];
const format = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
export const money = (n: string | number) => format.format(Number(n)) + " ₽";
export function useChart(id: string, modes: string[]) {
  const [mode, set] = useState(() => {
    try {
      const saved = localStorage.getItem(id);
      if (saved && modes.includes(saved)) return saved;
    } catch {}
    return modes[0];
  });
  return {
    mode,
    menu: (
      <select
        className="chartPicker"
        aria-label={
          id.endsWith("trend") ? "Вид динамики" : "Вид формирования прибыли"
        }
        value={mode}
        onChange={(e) => {
          set(e.target.value);
          try {
            localStorage.setItem(id, e.target.value);
          } catch {}
        }}
      >
        {modes.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
    ),
  };
}

export function useBridgeChart(owner: string) {
  return useChart(owner + ".bridge", ["Круговая", "Каскад", "Столбцы"]);
}
export function useTrendChart(owner: string) {
  return useChart(owner + ".trend", ["Линии", "Столбцы", "Площадь", "Таблица"]);
}
export function usePlotWidth(mode: string, hasData: boolean) {
  const plot = useRef<HTMLDivElement>(null);
  const [available, measure] = useState(640);
  useEffect(() => {
    if (!plot.current) return;
    const observer = new ResizeObserver(([entry]) =>
      measure(Math.floor(entry.contentRect.width)),
    );
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, [mode, hasData]);
  return { plot, available };
}
export function plotWidth(available: number, count: number) {
  return Math.max(Math.min(available, 960), count * 42, 300);
}
export function Trend({
  inspect,
  report,
  from,
  to,
  owner,
}: {
  report: Profit;
  from: string;
  to: string;
  owner: string;
  inspect: (day: string | undefined, metric: "revenue" | "profit") => void;
}) {
  const { mode, menu } = useTrendChart(owner);
  const [focus, choose] = useState("");
  const { plot, available } = usePlotWidth(
    mode,
    Object.keys(report.daily).length > 0,
  );
  const days = Object.keys(report.daily).sort();
  if (!days.length) return null;
  const first = Date.parse(from || days[0]),
    last = Date.parse(to || days[days.length - 1]);
  const count = (last - first) / 86400000 + 1;
  const buckets = new Map(report.trend.map((b) => [b.start, b]));
  const unit = report.trend[0]?.unit;
  const dates = unit
    ? report.trend.map((b) => b.start)
    : count > 0 && count <= 120
      ? Array.from({ length: count }, (_, i) =>
          new Date(first + i * 86400000).toISOString().slice(0, 10),
        )
      : days;
  const index = dates.indexOf(focus);
  const series = ["revenue", "profit"] as const;
  const values = dates.map((d) =>
    series.map((key) =>
      Number((buckets.get(d) ?? report.daily[d])?.[key] ?? 0),
    ),
  );
  const amounts = values[index] ?? [
    Number(report.revenue),
    Number(report.profit),
  ];
  let min = 0,
    max = 0;
  for (const [a, b] of values) {
    min = Math.min(min, a, b);
    max = Math.max(max, a, b);
  }
  const width = plotWidth(available, dates.length),
    dx = width / dates.length;
  const y = (n: number) => 180 - (156 * (n - min)) / (max - min || 1);
  const label = (d: string) =>
    unit === "year"
      ? d.slice(0, 4)
      : unit
        ? d.slice(5, 7) + "." + d.slice(0, 4)
        : d.split("-").reverse().join(".");
  return (
    <section className="panel trend">
      <h2 className="row">
        Динамика{" "}
        {unit === "year" ? "по годам" : unit ? "по месяцам" : "по дням"} {menu}
      </h2>

      {mode === "Таблица" ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Выручка</th>
                <th>Прибыль</th>
              </tr>
            </thead>
            <tbody>
              {dates.map((d, i) => (
                <tr key={d}>
                  <td>{label(d)}</td>
                  <td className={values[i][0] < 0 ? "negative" : ""}>
                    <button
                      className="dayAmount"
                      onClick={() => inspect(d, "revenue")}
                    >
                      {money(values[i][0])}
                    </button>
                  </td>
                  <td className={values[i][1] < 0 ? "negative" : ""}>
                    <button
                      className="dayAmount"
                      onClick={() => inspect(d, "profit")}
                    >
                      {money(values[i][1])}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="legend">
            <span>{index < 0 ? "За период" : label(dates[index])}</span>
            <span className={amounts[0] < 0 ? "negative" : ""}>
              <button
                className="dayAmount"
                onClick={() => inspect(dates[index], "revenue")}
              >
                Выручка {money(amounts[0])}
              </button>
            </span>
            <span className={amounts[1] < 0 ? "negative" : ""}>
              <button
                className="dayAmount"
                onClick={() => inspect(dates[index], "profit")}
              >
                Прибыль {money(amounts[1])}
              </button>
            </span>
          </div>
          <div ref={plot} className="scroll">
            <svg
              role="group"
              aria-label="Выручка и прибыль по дням"
              viewBox={`0 0 ${width} 218`}
              style={{
                width: "100%",
                minWidth: dates.length <= 7 ? 0 : dates.length * 42,
                maxHeight: 320,
              }}
            >
              {[0, max, min].map((n, i) => (
                <path key={i} d={`M0 ${y(n)}H${width}`} stroke="#fff2" />
              ))}
              {series.map((key, j) => {
                const points = values
                  .map((p, i) => (i + 0.5) * dx + "," + y(p[j]))
                  .join(" ");
                return (
                  <g key={key} color={j ? "#92d6bc" : "#efd0a0"}>
                    {mode === "Площадь" && (
                      <polygon
                        points={`${dx / 2},${y(0)} ${points} ${width - dx / 2},${y(0)}`}
                        fill="currentColor"
                        opacity=".17"
                      />
                    )}
                    {mode !== "Столбцы" && (
                      <polyline
                        points={points}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                      />
                    )}
                    {values.map((p, i) =>
                      mode === "Столбцы" ? (
                        <rect
                          key={i}
                          x={(i + 0.5) * dx + (j ? 1 : -17)}
                          y={Math.min(y(0), y(p[j]))}
                          width="16"
                          height={Math.abs(y(p[j]) - y(0))}
                          fill={p[j] < 0 ? "var(--red)" : "currentColor"}
                          rx="3"
                        />
                      ) : (
                        <circle
                          key={i}
                          cx={(i + 0.5) * dx}
                          cy={y(p[j])}
                          r={index === i ? 5 : 3}
                          fill={p[j] < 0 ? "var(--red)" : "currentColor"}
                        />
                      ),
                    )}
                  </g>
                );
              })}
              {dates.map((d, i) => (
                <g
                  key={d}
                  onPointerMove={(e) => {
                    if (e.pointerType === "mouse") choose(d);
                  }}
                  onPointerLeave={() => choose("")}
                >
                  <text
                    x={(i + 0.5) * dx}
                    y="205"
                    fontSize={dx < 54 ? 11 : 13}
                    textAnchor="middle"
                    fill="#decfba"
                  >
                    {unit
                      ? label(d).replace(/\.\d{2}/, ".")
                      : label(d).slice(0, 5)}
                  </text>
                  <rect
                    x={i * dx}
                    width={dx}
                    height="212"
                    rx="6"
                    fill={i === index ? "#fff1" : "transparent"}

                    onClick={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      const height =
                        ((event.clientY - rect.top) * 212) / rect.height;
                      const revenue =
                        mode === "Столбцы"
                          ? event.clientX < rect.left + rect.width / 2
                          : Math.abs(height - y(values[i][0])) <
                            Math.abs(height - y(values[i][1]));
                      inspect(d, revenue ? "revenue" : "profit");
                    }}
                  />
                  {series.map((metric, k) => {
                    const overlap =
                      Math.abs(y(values[i][0]) - y(values[i][1])) < 20;
                    return (
                      <circle
                        key={metric}
                        cx={
                          (i + 0.5) * dx +
                          (mode === "Столбцы" || overlap ? (k ? 9 : -9) : 0)
                        }
                        cy={y(values[i][k])}
                        r={mode === "Столбцы" || overlap ? 9 : 10}
                        fill="transparent"
                        tabIndex={0}
                        role="button"
                        aria-label={
                          (k ? "Прибыль" : "Выручка") + " за " + label(d)
                        }

                        onClick={() => inspect(d, metric)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            inspect(d, metric);
                          }
                        }}
                      />
                    );
                  })}
                </g>
              ))}
            </svg>
          </div>
        </>
      )}
    </section>
  );
}

export function Operations({
  report,
  page,
  onPage,
  inspect,
}: {
  report: Profit;
  page: number;
  onPage: (n: number) => void;
  inspect: (line: string) => void;
}) {
  const names: Record<string, string> = {
    sale: "Продажа",
    return: "Возврат",
    expense: "Расход",
  };
  return (
    <section className="panel">
      <h2>Операции · {report.operation_count}</h2>
      <div className="scroll">
        <table className="operations">
          <thead>
            <tr>
              {[
                "Дата",
                "Операция",
                "Площадка",
                "Товар · SKU",
                "Количество",
                "Выручка",
                "Себестоимость",
                "Расходы",
                "Прибыль",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.operations.map((r) => (
              <tr key={r.date + r.line}>
                <td>{r.date.split("-").reverse().join(".")}</td>
                <td data-label="Операция">
                  <button
                    className="ledgerLink"
                    onClick={() => inspect(r.line)}
                  >
                    {names[r.kind] ?? r.kind} ↗
                  </button>
                </td>
                <td data-label="Площадка">{r.market || "—"}</td>
                <td data-label="Товар · SKU">
                  {r.product} · {r.sku}
                </td>
                <td data-label="Количество">
                  {r.kind === "expense" ? "—" : r.quantity}
                </td>
                <td
                  data-label="Выручка"
                  className={Number(r.revenue) < 0 ? "negative" : ""}
                >
                  {money(r.revenue)}
                </td>
                <td
                  data-label="Себестоимость"
                  className={Number(r.cogs) < 0 ? "negative" : ""}
                >
                  {money(r.cogs)}
                </td>
                <td
                  data-label="Расходы"
                  className={Number(r.expenses) < 0 ? "negative" : ""}
                >
                  {money(r.expenses)}
                </td>
                <td
                  data-label="Прибыль"
                  className={Number(r.profit) < 0 ? "negative" : ""}
                >
                  {money(r.profit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row">
        {page > 1 && <button onClick={() => onPage(page - 1)}>Назад</button>}
        {page * 25 < report.operation_count && (
          <button onClick={() => onPage(page + 1)}>Далее</button>
        )}
      </div>
    </section>
  );
}
