import { ChartPicker } from "@/features/reports/charts/ChartPicker";
import { useTrendChart } from "@/features/reports/charts/useChart";
import { usePlotWidth } from "@/features/reports/charts/usePlotWidth";
import type { Profit } from "@/features/reports/model/types";
import { money } from "@/shared/format/money";
import { useState } from "react";
import { trendData } from "./trendData";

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
  const chart = useTrendChart(owner);
  const { mode } = chart;
  const [focus, choose] = useState("");
  const { plot, available } = usePlotWidth(
    mode,
    Object.keys(report.daily).length > 0,
  );
  const data = trendData(report, from, to, focus, available);
  if (!data) return null;
  const {
    dates,
    index,
    series,
    values,
    amounts,
    min,
    max,
    width,
    dx,
    y,
    label,
    unit,
  } = data;
  return (
    <section className="panel trend">
      <h2 className="row">
        Динамика{" "}
        {unit === "year" ? "по годам" : unit ? "по месяцам" : "по дням"}{" "}
        <ChartPicker chart={chart} />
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
