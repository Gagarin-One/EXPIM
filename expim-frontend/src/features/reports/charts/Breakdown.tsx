import { RevenueRing } from "@/features/reports/charts/RevenueRing";
import type { Interact } from "@/features/reports/charts/types";
import type { Profit } from "@/features/reports/model/types";
import { money } from "@/shared/format/money";

export function Breakdown({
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
