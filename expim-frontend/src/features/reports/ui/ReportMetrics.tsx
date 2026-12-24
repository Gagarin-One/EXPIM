import { margin } from "@/features/reports/model/format";
import { comparable } from "@/features/reports/model/statement";
import { Comparison, Delta } from "@/features/reports/ui/Comparison";
import { money } from "@/shared/format/money";
import type { Profit } from "../model/types";

type Props = { threshold: number; stockLabel: string; report: Profit };
export function ReportMetrics({ threshold, report, stockLabel }: Props) {
  return (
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
                      (r) => r.code === ["profit", "revenue", "margin"][index],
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
          За этот период нет продаж, возвратов и расходов. Остатки указаны на
          конец периода.
        </p>
      )}
    </>
  );
}
