import type { Interact } from "@/features/reports/charts/types";
import type { Profit } from "@/features/reports/model/types";
import { money } from "@/shared/format/money";

export function Waterfall({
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
