import { ChartPicker } from "@/features/reports/charts/ChartPicker";
import { useTrendChart } from "@/features/reports/charts/useChart";
import {
  plotWidth,
  usePlotWidth,
} from "@/features/reports/charts/usePlotWidth";

export function Daily({
  owner,
  from,
  to,
}: {
  owner: string;
  from: string;
  to: string;
}) {
  const chart = useTrendChart(owner);
  const { mode } = chart;
  const { plot, available } = usePlotWidth(mode, true);
  const days =
    from && to ? (Date.parse(to) - Date.parse(from)) / 86400000 + 1 : 7;
  const years = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
  const count =
    days > 3653
      ? years + 1
      : days > 120
        ? years * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1
        : days > 0
          ? days
          : 7;
  return (
    <section className="panel trend" aria-hidden="true" inert>
      <h2 className="row">
        Динамика{" "}
        {days > 3653 ? "по годам" : days > 120 ? "по месяцам" : "по дням"}{" "}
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
              {Array.from({ length: Math.min(count, 10) }, (_, i) => (
                <tr key={i}>
                  {[0, 1, 2].map((j) => (
                    <td key={j}>
                      <span className="bone" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="legend skLegend">
            <span className="bone" />
            <span className="bone" />
            <span className="bone" />
          </div>
          <div className="skPlot" ref={plot}>
            <div
              className="skSeries"
              style={{
                aspectRatio: plotWidth(available, count) + " / 218",
                minWidth: count > 7 ? count * 42 : 0,
              }}
            >
              <svg viewBox="0 0 640 218" preserveAspectRatio="none">
                {[24, 102, 180].map((y) => (
                  <path key={y} d={"M0 " + y + " H640"} stroke="#fff1" />
                ))}
                {mode === "Столбцы" ? (
                  [52, 86, 60, 106, 82, 140, 110].map((h, i) => (
                    <rect
                      key={i}
                      x={i * 91 + 28}
                      y={180 - h}
                      height={h}
                      width="34"
                      rx="4"
                    />
                  ))
                ) : (
                  <path
                    d={
                      "M8 152L108 128 210 141 314 91 420 110 526 50 632 81" +
                      (mode === "Площадь" ? "V180H8Z" : "")
                    }
                    fill={mode === "Площадь" ? "#efd0a00a" : "none"}
                    stroke="#efd0a020"
                    strokeWidth="3"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </svg>
              <div>
                {Array.from({ length: Math.min(count, 20) }, (_, i) => (
                  <span className="bone" key={i} />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
