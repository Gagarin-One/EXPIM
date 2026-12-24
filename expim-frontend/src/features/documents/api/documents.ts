import { api } from "@/api/client";
import { collect } from "@/api/collect";
import type { S } from "@/entities/document/types";
import type { Filters } from "../model/filters";
export function listDocuments(
  sale: boolean,
  { from, to, market, warehouse, search, sku }: Filters,
  page: number,
  signal: AbortSignal,
) {
  const query = {
    page,
    start: from ? from + "T00:00:00+03:00" : undefined,
    end: to ? to + "T23:59:59.999999+03:00" : undefined,
    market: market || undefined,
    warehouse: warehouse || undefined,
    search: search || undefined,
    article: sku,
  };
  return api.GET(sale ? "/api/v1/sales/" : "/api/v1/receipts/", {
    params: { query },
    signal,
  });
}
export async function documentOptions(
  id: string,
  sale: boolean,
  signal: AbortSignal,
) {
  const [listings, cabinets, suppliers] = await Promise.all([
    sale
      ? collect<S["Listings"]>(signal, (page) =>
          api.GET("/api/v1/listings/", {
            params: {
              query: { variant__public_id: id, page, page_size: 100 },
            },
            signal,
          }),
        )
      : [],
    sale
      ? collect<S["Cabinets"]>(signal, (page) =>
          api.GET("/api/v1/cabinets/", {
            params: { query: { page, page_size: 100 } },
            signal,
          }),
        )
      : [],
    sale
      ? []
      : collect<S["Suppliers"]>(signal, (page) =>
          api.GET("/api/v1/suppliers/", {
            params: { query: { page, page_size: 100 } },
            signal,
          }),
        ),
  ]);
  return { listings, cabinets, suppliers };
}

export function saveDocument(
  key: string,
  document:
    | { sale: true; body: S["SaleRequest"] }
    | { sale: false; body: S["ReceiptRequest"] },
) {
  const params = { header: { "Idempotency-Key": key } };
  return document.sale
    ? api.POST("/api/v1/sales/", { params, body: document.body })
    : api.POST("/api/v1/receipts/", { params, body: document.body });
}
