import type { Interact } from "@/features/reports/charts/types";
import type { Profit } from "@/features/reports/model/types";
import { money } from "@/shared/format/money";

export const percent = new Intl.NumberFormat("ru-RU", {
  style: "percent",
  maximumFractionDigits: 2,
});

export const palette = [
  "#f09285",
  "#c89cd7",
  "#8fbbda",
  "#e5a56a",
  "#81bcb5",
  "#cf7595",
];

export function RevenueRing({
  interact,
  active,
  report,
  costs,
}: {
  interact: Interact;
  active: number | null;
  report: Profit;
  costs: [string, string][];
}) {
  const revenue = Number(report.revenue),
    profit = Number(report.profit);
  const expenseOnly = profit < 0 || revenue <= 0;
  const base = expenseOnly
    ? Number(report.cogs) + Number(report.expenses)
    : revenue;
  const title = expenseOnly ? "Затраты" : "Выручка";
  const items = [
    {
      index: 1,
      name: "Себестоимость",
      amount: Number(report.cogs),
      income: false,
      color: "#c66666",
    },
    ...costs.map(([name, v], i) => ({
      name,
      index: i + 2,
      amount: Number(v),
      income: false,
      color: palette[i % palette.length],
    })),
    ...(expenseOnly
      ? []
      : [
          {
            index: costs.length + 2,
            name: "Прибыль",
            amount: profit,
            income: true,
            color: "#efd09b",
          },
        ]),
  ].filter((item) => item.amount !== 0);
  if (base <= 0 || items.some((item) => item.amount < 0))
    return (
      <p role="status">
        {items.length
          ? "Для отрицательных долей выберите каскад или столбцы."
          : "Нет данных для диаграммы за этот период."}
      </p>
    );
  const selected = items.find((item) => item.index === active);
  return (
    <div className="ringWrap">
      <div className="ringLayout">
        <div
          className="ring liveRing"
          role="group"
          aria-label={title + " · " + money(base)}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {items.map(({ amount, index, color, name }, i) => {
              const offset =
                (items.slice(0, i).reduce((sum, item) => sum + item.amount, 0) /
                  base) *
                100;
              const length =
                i === items.length - 1 ? 100 - offset : (amount / base) * 100;
              const { onMouseEnter, onMouseLeave, onClick } = interact(index);
              return (
                <circle
                  key={index}
                  data-name={name}
                  data-active={active === index}
                  opacity={selected && selected.index !== index ? 0.4 : 1}
                  cx="50"
                  cy="50"
                  r="43"
                  pathLength="100"
                  fill="none"
                  stroke={color}
                  strokeWidth={active === index ? 14 : 13}
                  strokeDasharray={length + " " + (100 - length)}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 50 50)"
                  onMouseEnter={onMouseEnter}
                  onMouseLeave={onMouseLeave}
                  onClick={onClick}
                />
              );
            })}
          </svg>
          <div>
            {!expenseOnly && (
              <button
                className="ringCenter"
                aria-label="Выручка"
                {...interact(0)}
              />
            )}
            <small>{selected?.name ?? title}</small>
            <strong>
              {selected ? percent.format(selected.amount / base) : money(base)}
            </strong>
            {selected && <small>{money(selected.amount)}</small>}
          </div>
        </div>
        <div className="ringLegend">
          {items.map(({ name, amount, color, income, index }) => (
            <button type="button" key={index} {...interact(index)}>
              <span style={{ background: color }} />
              <span>
                {name}
                <small className={income ? "" : "negative"}>
                  {money(income ? amount : -amount)}
                </small>
              </span>
              <b>{percent.format(amount / base)}</b>
            </button>
          ))}
        </div>
      </div>
      {expenseOnly && (
        <p>
          Доли рассчитаны от затрат.{" "}
          <span className={profit < 0 ? "negative" : ""}>
            Результат {money(profit)}
          </span>
        </p>
      )}
    </div>
  );
}
