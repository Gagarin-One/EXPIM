import type { Profit } from "@/features/reports/model/types";
import { money } from "@/shared/format/money";

export function Operations({
  report,
  page,
  onPage,
  inspect,
}: {
  report: Profit;
  page: number;
  onPage: (n: number) => void;
  inspect: (line: string) => void;
}) {
  const names: Record<string, string> = {
    sale: "Продажа",
    return: "Возврат",
    expense: "Расход",
  };
  return (
    <section className="panel">
      <h2>Операции · {report.operation_count}</h2>
      <div className="scroll">
        <table className="operations">
          <thead>
            <tr>
              {[
                "Дата",
                "Операция",
                "Площадка",
                "Товар · SKU",
                "Количество",
                "Выручка",
                "Себестоимость",
                "Расходы",
                "Прибыль",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.operations.map((r) => (
              <tr key={r.date + r.line}>
                <td>{r.date.split("-").reverse().join(".")}</td>
                <td data-label="Операция">
                  <button
                    className="ledgerLink"
                    onClick={() => inspect(r.line)}
                  >
                    {names[r.kind] ?? r.kind} ↗
                  </button>
                </td>
                <td data-label="Площадка">{r.market || "—"}</td>
                <td data-label="Товар · SKU">
                  {r.product} · {r.sku}
                </td>
                <td data-label="Количество">
                  {r.kind === "expense" ? "—" : r.quantity}
                </td>
                <td
                  data-label="Выручка"
                  className={Number(r.revenue) < 0 ? "negative" : ""}
                >
                  {money(r.revenue)}
                </td>
                <td
                  data-label="Себестоимость"
                  className={Number(r.cogs) < 0 ? "negative" : ""}
                >
                  {money(r.cogs)}
                </td>
                <td
                  data-label="Расходы"
                  className={Number(r.expenses) < 0 ? "negative" : ""}
                >
                  {money(r.expenses)}
                </td>
                <td
                  data-label="Прибыль"
                  className={Number(r.profit) < 0 ? "negative" : ""}
                >
                  {money(r.profit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row">
        {page > 1 && <button onClick={() => onPage(page - 1)}>Назад</button>}
        {page * 25 < report.operation_count && (
          <button onClick={() => onPage(page + 1)}>Далее</button>
        )}
      </div>
    </section>
  );
}
