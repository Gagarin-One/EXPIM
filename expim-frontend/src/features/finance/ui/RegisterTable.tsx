import { categories, date } from "@/features/finance/model/register";
import type { RegisterProps } from "@/features/finance/model/useRegister";
import { useRegister } from "@/features/finance/model/useRegister";
import { money } from "@/shared/format/money";

type Props = Pick<RegisterProps, "inspect"> &
  Pick<ReturnType<typeof useRegister>, "showEntry" | "labels"> & {
    data: NonNullable<ReturnType<typeof useRegister>["data"]>;
  };
export function RegisterTable({ inspect, showEntry, data, labels }: Props) {
  return (
    <>
      <div className="scroll">
        <table className="operations">
          <thead>
            <tr>
              {labels.map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.results.map((row) => {
              function metric(key: string) {
                if (!("snapshot" in row)) return "—";
                const value = (
                  row.snapshot as Record<string, unknown> | null
                )?.[key];
                return typeof value === "string" ? (
                  <span className={Number(value) < 0 ? "negative" : ""}>
                    {money(value)}
                  </span>
                ) : (
                  "—"
                );
              }
              const cells =
                "postings" in row
                  ? [
                      date(row.date),
                      <button
                        key={row.public_id}
                        className="ledgerLink"
                        onClick={() => showEntry(row)}
                      >
                        {row.market ?? "Склад"} · {row.sku} ↗
                        <small>№ {row.document.slice(-8)}</small>
                      </button>,
                      ...[true, false].map((side) =>
                        row.postings
                          .filter((p) => p.debit === side)
                          .map((p) => p.code + " · " + p.title)
                          .join(", "),
                      ),
                      money(row.postings[0].amount),
                    ]
                  : "code" in row
                    ? [
                        row.code,
                        row.group ? (
                          row.title
                        ) : (
                          <button
                            className="ledgerLink"
                            onClick={() => inspect(row.code)}
                          >
                            {row.title} ↗
                          </button>
                        ),
                        categories[row.category],
                        row.parent_code ?? "—",
                        row.group ? "Группа" : row.active ? "Активен" : "Архив",
                      ]
                    : [
                        date(row.through),
                        row.actor,
                        metric("revenue"),
                        metric("expenses"),
                        metric("profit"),
                      ];
              return (
                <tr key={row.public_id}>
                  {cells.map((v, i) => (
                    <td key={labels[i]} data-label={labels[i]}>
                      {v}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
