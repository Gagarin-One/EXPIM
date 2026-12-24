import { OperationDetails } from "@/entities/document/OperationDetails";
import { ProductData } from "@/entities/product/ProductData";
import { Trend } from "@/features/reports/charts/Trend";
import { date } from "@/features/reports/model/format";
import type { OverviewProps } from "@/features/reports/model/useOverview";
import { useOverview } from "@/features/reports/model/useOverview";
import { ChartDetail } from "@/features/reports/ui/ChartDetail";
import { Operations } from "@/features/reports/ui/Operations";
import { ProductResults } from "@/features/reports/ui/ProductResults";
import { ProfitBreakdown } from "@/features/reports/ui/ProfitBreakdown";
import { ReportMetrics } from "@/features/reports/ui/ReportMetrics";
import { ReportSkeleton } from "@/features/reports/ui/ReportSkeleton";
import { ReportToolbar } from "@/features/reports/ui/ReportToolbar";
import { StatementView } from "@/features/reports/ui/StatementView";

export function Overview(props: OverviewProps) {
  const { owner, product, purchases = false, demo, inspect, finance } = props;
  const {
    toolbar,
    line,
    openLine,
    page,
    go,
    chart,
    report,
    error,
    refresh,
    scope,
    stockLabel,
    breakdown,
  } = useOverview(props);
  const { skus, threshold, range, market, navigate, marketURL, period } =
    toolbar;
  const { costs, detail, showDetail, active, interact } = breakdown;
  return (
    <>
      <ReportToolbar
        product={product}
        demo={demo}
        finance={finance}
        filters={toolbar}
      />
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
                  onClick={toolbar.dialogState.openFilters}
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
              <ReportMetrics
                threshold={threshold}
                report={report}
                stockLabel={stockLabel}
              />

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
              <ProfitBreakdown
                product={product}
                market={market}
                chart={chart}
                navigate={navigate}
                marketURL={marketURL}
                report={report}
                costs={costs}
                active={active}
                interact={interact}
              />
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
            <ProductResults
              product={product}
              finance={finance}
              threshold={threshold}
              report={report}
            />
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
