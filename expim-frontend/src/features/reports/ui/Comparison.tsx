import type { Row, Statement } from "@/features/reports/model/statement";
import { baseline, comparable } from "@/features/reports/model/statement";
import { money } from "@/shared/format/money";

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
