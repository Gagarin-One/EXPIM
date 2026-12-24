import { api } from "@/api/client";
import type { Range } from "@/shared/period/types";

export function searchSku(query: string, page: number, signal: AbortSignal) {
  return api.GET("/api/v1/variants/", {
    signal,
    params: { query: { search: query.trim(), page, page_size: 30 } },
  });
}

export function searchVariants(
  search: string,
  page: number,
  signal: AbortSignal,
) {
  return api.GET("/api/v1/variants/", {
    params: { query: { search, page } },
    signal,
  });
}

export function productStock(
  id: string,
  article: string[],
  stockPage: number,
  signal: AbortSignal,
) {
  return api.GET("/api/v1/inventory/", {
    params: {
      query: { variant__product__public_id: id, article, page: stockPage },
    },
    signal,
  });
}
export function purchasePrices(
  id: string,
  article: string[],
  pricePage: number,
  range: Range,
  signal: AbortSignal,
) {
  return api.GET("/api/v1/purchase-prices/", {
    params: {
      query: {
        product: id,
        page: pricePage,
        article,
        start: range.from ? range.from + "T00:00:00+03:00" : undefined,
        end: range.to ? range.to + "T23:59:59.999999+03:00" : undefined,
      },
    },
    signal,
  });
}
