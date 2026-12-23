import { useState } from "react";
import type { components } from "../api/schema";
import { ChartDetail, type Slice, type Scope } from "./chart-detail";
import { money } from "./analytics";

type Statement = components["schemas"]["Statement"];
type Row = components["schemas"]["StatementRow"];
export function comparable(data?: Statement) {
  return data?.rows[0]?.previous != null;
}
function baseline(data: Statement) {
  const d = (s: string) => s.split("-").reverse().join(".");
  if (!data.start || !data.end) return "";
  const dates =
    data.start === data.end
      ? d(data.start)
      : d(data.start) + " – " + d(data.end);
  return "Сравнение с периодом " + dates;
}
export function Delta({ row }: { row?: Row }) {
  if (row?.delta == null) return <>—</>;
  const n = Number(row.delta);
  const cost = ["detail", "expenses", "cogs"].includes(row.code);
  return (
    <span className={!n ? "" : (cost ? n > 0 : n < 0) ? "negative" : "gain"}>
      {n > 0 ? "+" : ""}
      {row.code === "margin"
        ? row.delta.replace(".", ",") + " п. п."
        : money(row.delta)}
    </span>
  );
}
export function Comparison({ data }: { data: Statement }) {
  if (!comparable(data)) return null;
  return <p className="baseline">{baseline(data)}</p>;
}
export function StatementView({
  data,
  scope,
  inspect,
  threshold,
  period,
}: {
  data: Statement;
  scope: Scope;
  inspect?: (
    expense: string,
    metric?: string,
    start?: string,
    end?: string,
  ) => void;
  threshold: number;
  period: string;
}) {
  const [detail, set] = useState<{ slice: Slice; prior: boolean } | null>(null);
  function cell(row: Row, prior: boolean) {
    const value = prior ? row.previous : row.current;
    if (value == null) return "—";
    if (row.code === "margin")
      return (
        <span className={Number(value) < threshold ? "negative" : ""}>
          {value.replace(".", ",")}%
        </span>
      );
    const metrics: Record<string, Slice["metric"]> = {
      expenses: "expense",
      detail: "expense",
      gross: "gross",
      profit: "profit",
      revenue: "revenue",
      cogs: "cogs",
    };
    const metric = metrics[row.code];
    if (!metric) return money(value);
    return (
      <button
        title="Показать расчёт суммы"
        aria-label={
          row.name +
          ", " +
          (prior ? "предыдущий" : "выбранный") +
          " период, " +
          money(value)
        }
        className={Number(value) < 0 ? "negative" : ""}
        onClick={() =>
          set({
            prior,
            slice: {
              metric,
              name: row.name,
              value,
              expense: row.code === "detail" ? row.name : undefined,
            },
          })
        }
      >
        {money(value)}
      </button>
    );
  }
  return (
    <section className="panel pnl">
      <h2>Прибыли и убытки</h2>
      <Comparison data={data} />
      <table className={comparable(data) ? "" : "singlePeriod"}>
        <StatementHead compare={comparable(data)} />
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.code + row.name} data-code={row.code}>
              <th scope="row">
                {row.code === "detail" && inspect ? (
                  <button
                    title="Открыть журнал проводок"
                    onClick={() => inspect(row.name)}
                  >
                    {row.name} ↗
                  </button>
                ) : (
                  row.name
                )}
              </th>
              <td>{cell(row, false)}</td>
              {comparable(data) && (
                <>
                  <td>{cell(row, true)}</td>
                  <td>
                    <Delta row={row} />
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {detail && (
        <ChartDetail
          journal={
            inspect
              ? () =>
                  inspect(
                    detail.slice.expense || "",
                    detail.slice.metric,
                    detail.prior ? data.start! : scope.start,
                    detail.prior ? data.end! : scope.end,
                  )
              : undefined
          }
          slice={detail.slice}
          scope={
            detail.prior
              ? { ...scope, start: data.start!, end: data.end! }
              : scope
          }
          caption={[
            detail.prior ? baseline(data) : period,
            scope.line__document__cabinet__market,
            scope.sku.join(", "),
          ]
            .filter(Boolean)
            .join(" · ")}
          close={() => set(null)}
        />
      )}
    </section>
  );
}

export function StatementHead({ compare = false }: { compare?: boolean }) {
  return (
    <thead>
      <tr>
        <th>Статья</th>
        <th>{compare ? "Выбранный период" : "Значение"}</th>
        {compare && (
          <>
            <th>Предыдущий</th>
            <th>Изменение</th>
          </>
        )}
      </tr>
    </thead>
  );
}
