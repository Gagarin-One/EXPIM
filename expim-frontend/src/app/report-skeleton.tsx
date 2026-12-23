import { StatementHead } from "./statement";
import Skeleton, { Lines, Metrics, TableSkeleton } from "./skeleton";
import {
  useTrendChart,
  usePlotWidth,
  plotWidth,
  useBridgeChart,
} from "./analytics";
import type { ReactNode } from "react";

const six = [0, 1, 2, 3, 4, 5];
function Daily({
  owner,
  from,
  to,
}: {
  owner: string;
  from: string;
  to: string;
}) {
  const { mode, menu } = useTrendChart(owner);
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
        {menu}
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
function Bridge({ mode }: { mode: string }) {
  if (mode === "Круговая")
    return (
      <div className="ringWrap">
        <div className="ringLayout">
          <div className="ring bone">
            <div>
              <span className="bone skName" />
              <span className="bone skAmount" />
            </div>
          </div>
          <div className="ringLegend">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="skSegment">
                <span className="bone" />
                <div>
                  <span className="bone skName" />
                  <span className="bone skAmount" />
                </div>
                <span className="bone" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  const rows = six.map((i) => (
    <div key={i}>
      <div className="row skLine">
        <span className="bone skName" />
        <span className="bone skAmount" />
      </div>
      <div className="track">
        <span
          className="bone"
          style={{ width: [95, 75, 60, 37, 48, 68][i] + "%" }}
        />
      </div>
    </div>
  ));
  if (mode === "Столбцы") return <div className="breakBars">{rows}</div>;
  return (
    <>
      <div className="compactChart">{rows}</div>
      <div className="scroll plot">
        <div className="chart skCascade">
          <div className="axis" />
          {six.map((i) => (
            <div className="step" key={i}>
              <span
                className="bone"
                style={{
                  bottom: [0, 54, 45, 36, 26, 0][i] + "%",
                  height: [84, 30, 9, 9, 10, 26][i] + "%",
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
export default function ReportSkeleton({
  owner,
  market,
  product,
  finance,
  chart,
  from,
  to,
  stockLabel,
}: {
  owner: string;
  market: string;
  product: boolean;
  finance: boolean;
  chart: { mode: string; menu: ReactNode };
  from: string;
  to: string;
  stockLabel: string;
}) {
  if (finance)
    return (
      <Skeleton shape="report">
        <section className="panel pnl">
          <h2>Прибыли и убытки</h2>

          <table className="singlePeriod" aria-hidden="true">
            <StatementHead />
            <tbody>
              {Array.from({ length: 9 }, (_, i) => (
                <tr key={i}>
                  <th>
                    <span className="bone skName" />
                  </th>
                  <td>
                    <span className="bone skAmount" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </Skeleton>
    );
  return (
    <Skeleton shape="report">
      <Metrics labels={["Прибыль", "Выручка", "Маржа", stockLabel]} />

      <Daily owner={owner} from={from} to={to} />
      <div className="gridView" aria-hidden="true" inert>
        <section className="panel graph">
          <h2 className="row">Формирование прибыли {chart.menu}</h2>
          <Bridge mode={chart.mode} />
        </section>
        <section className="panel">
          <h2 className="row">
            Расходы
            <span className="bone skAmount" />
          </h2>
          <div className="skExpenseLines">
            <Lines count={3} />
          </div>
        </section>
        <section className="panel">
          <h2>{market ? "Показатели площадки" : "Прибыль по площадкам"}</h2>
          <Lines count={market ? 3 : 2} icon={!market} />
        </section>
      </div>
      {product ? (
        <div className="panel">
          <Lines count={2} />
        </div>
      ) : (
        <section className="panel products" aria-hidden="true">
          <h2>Эффективность товаров</h2>
          <TableSkeleton
            headers={[
              "Товар",
              "Выручка",
              "Себестоимость",
              "Расходы",
              "Прибыль",
              "Маржа",
            ]}
            rows={2}
          />
        </section>
      )}
    </Skeleton>
  );
}

export function ProductSkeleton({
  owner,
  finance,
  from,
  to,
}: {
  owner: string;
  finance: boolean;
  from: string;
  to: string;
}) {
  const chart = useBridgeChart(owner);
  return (
    <>
      <Skeleton shape="product">
        <header>
          <span className="bone" />
          {finance && <span className="bone" />}
        </header>
        {finance && (
          <div className="channels">
            <span className="bone" />
            <span className="bone" />
            <span className="bone" />
          </div>
        )}
      </Skeleton>
      {finance ? (
        <ReportSkeleton
          owner={owner}
          finance={false}
          product
          market=""
          chart={chart}
          stockLabel="Остатки на конец периода"
          from={from}
          to={to}
        />
      ) : (
        <div className="panel">
          <Skeleton shape="compact" />
        </div>
      )}
    </>
  );
}
