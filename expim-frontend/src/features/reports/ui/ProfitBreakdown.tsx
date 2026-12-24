import { Breakdown } from "@/features/reports/charts/Breakdown";
import { ChartPicker } from "@/features/reports/charts/ChartPicker";
import { Waterfall } from "@/features/reports/charts/Waterfall";
import type { OverviewProps } from "@/features/reports/model/useOverview";
import { useOverview } from "@/features/reports/model/useOverview";
import { money } from "@/shared/format/money";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ChartMode } from "../charts/useChart";
import type { Profit } from "../model/types";
import type { useBreakdown } from "../model/useBreakdown";

type Props = Pick<OverviewProps, "product"> &
  Pick<
    ReturnType<typeof useOverview>["toolbar"],
    "market" | "navigate" | "marketURL"
  > &
  Pick<ReturnType<typeof useBreakdown>, "costs" | "active" | "interact"> & {
    report: Profit;
    chart: ChartMode;
  };
export function ProfitBreakdown({
  product,
  market,
  chart,
  navigate,
  marketURL,
  report,
  costs,
  active,
  interact,
}: Props) {
  return (
    <>
      <div className="gridView">
        <section className="panel graph">
          <h2 className="row">
            Формирование прибыли <ChartPicker chart={chart} />
          </h2>
          {chart.mode === "Каскад" ? (
            <Waterfall interact={interact} data={report} costs={costs} />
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
            <b className={Number(report.expenses) < 0 ? "negative" : ""}>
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
                <span className={Number(report.cogs) < 0 ? "negative" : ""}>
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
                  <span className={Number(v.profit) < 0 ? "negative" : ""}>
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
  );
}
