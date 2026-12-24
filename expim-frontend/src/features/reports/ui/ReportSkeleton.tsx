import { ChartPicker } from "@/features/reports/charts/ChartPicker";
import type { ChartMode } from "@/features/reports/charts/useChart";
import { Bridge } from "@/features/reports/ui/BreakdownSkeleton";
import { StatementHead } from "@/features/reports/ui/StatementHead";
import { Daily } from "@/features/reports/ui/TrendSkeleton";
import { Lines, Metrics, Skeleton, TableSkeleton } from "@/shared/ui/Skeleton";

export function ReportSkeleton({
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
  chart: ChartMode;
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
          <h2 className="row">
            Формирование прибыли <ChartPicker chart={chart} />
          </h2>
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
