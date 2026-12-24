import type { components } from "@/api/schema";

export type Statement = components["schemas"]["Statement"];

export type Row = components["schemas"]["StatementRow"];

export function comparable(data?: Statement) {
  return data?.rows[0]?.previous != null;
}

export function baseline(data: Statement) {
  const d = (s: string) => s.split("-").reverse().join(".");
  if (!data.start || !data.end) return "";
  const dates =
    data.start === data.end
      ? d(data.start)
      : d(data.start) + " – " + d(data.end);
  return "Сравнение с периодом " + dates;
}
