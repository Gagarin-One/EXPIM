import { api } from "@/api/client";
import type { Range } from "@/shared/period/types";

export function loadProfit(
  range: Range,
  market: string,
  productId: string | undefined,
  skus: string[],
  page: number,
  signal: AbortSignal,
) {
  return api.GET("/api/v1/reports/profit/", {
    params: {
      query: {
        compare: true,
        from: range.from || undefined,
        to: range.to || undefined,
        market: market || undefined,
        product: productId,
        sku: skus,
        page,
      },
    },
    signal,
  });
}
