import type { Slice } from "@/features/reports/model/detail";
import type { Profit } from "@/features/reports/model/types";
import { useState } from "react";

export function useBreakdown(report: Profit | null) {
  const costs = Object.entries(report?.costs ?? {}).sort(
    (a, b) => Number(b[1]) - Number(a[1]),
  );
  const [detail, showDetail] = useState<Slice | null>(null);
  const [active, highlight] = useState<number | null>(null);
  const slices: Slice[] = report
    ? [
        { name: "Выручка", metric: "revenue", value: report.revenue },
        { name: "Себестоимость", metric: "cogs", value: report.cogs },
        ...costs.map(([name, value]) => ({
          name,
          value,
          expense: name,
          metric: "expense" as const,
        })),
        { name: "Прибыль", metric: "profit", value: report.profit },
      ]
    : [];
  const interact = (index: number) => ({
    "data-active": active === index,
    onMouseEnter: () => highlight(index),
    onMouseLeave: () => highlight(null),
    onFocus: () => highlight(index),
    onBlur: () => highlight(null),
    onClick: () => {
      highlight(null);
      showDetail(slices[index]);
    },
  });
  return { costs, detail, showDetail, active, interact };
}
