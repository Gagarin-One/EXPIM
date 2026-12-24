import { api } from "@/api/client";

export function searchProducts(
  search: string,
  sku: string,
  market: string,
  page: number,
  signal: AbortSignal,
) {
  return api.GET("/api/v1/products/", {
    params: {
      query: {
        search,
        variant__sku: sku || undefined,
        variant__listing__cabinet__market: market || undefined,
        page,
      },
    },
    signal,
  });
}

export function getProduct(id: string, signal: AbortSignal) {
  return api.GET("/api/v1/products/{public_id}/", {
    params: { path: { public_id: id } },
    signal,
  });
}
