import type { Profit } from "../model/types";
import { plotWidth } from "./usePlotWidth";
export function trendData(
  report: Profit,
  from: string,
  to: string,
  focus: string,
  available: number,
) {
  const days = Object.keys(report.daily).sort();
  if (!days.length) return null;
  const first = Date.parse(from || days[0]),
    last = Date.parse(to || days[days.length - 1]);
  const count = (last - first) / 86400000 + 1;
  const buckets = new Map(report.trend.map((b) => [b.start, b]));
  const unit = report.trend[0]?.unit;
  const dates = unit
    ? report.trend.map((b) => b.start)
    : count > 0 && count <= 120
      ? Array.from({ length: count }, (_, i) =>
          new Date(first + i * 86400000).toISOString().slice(0, 10),
        )
      : days;
  const index = dates.indexOf(focus);
  const series = ["revenue", "profit"] as const;
  const values = dates.map((d) =>
    series.map((key) =>
      Number((buckets.get(d) ?? report.daily[d])?.[key] ?? 0),
    ),
  );
  const amounts = values[index] ?? [
    Number(report.revenue),
    Number(report.profit),
  ];
  let min = 0,
    max = 0;
  for (const [a, b] of values) {
    min = Math.min(min, a, b);
    max = Math.max(max, a, b);
  }
  const width = plotWidth(available, dates.length),
    dx = width / dates.length;
  const y = (n: number) => 180 - (156 * (n - min)) / (max - min || 1);
  const label = (d: string) =>
    unit === "year"
      ? d.slice(0, 4)
      : unit
        ? d.slice(5, 7) + "." + d.slice(0, 4)
        : d.split("-").reverse().join(".");
  return {
    dates,
    index,
    series,
    values,
    amounts,
    min,
    max,
    width,
    dx,
    y,
    label,
    unit,
  };
}
