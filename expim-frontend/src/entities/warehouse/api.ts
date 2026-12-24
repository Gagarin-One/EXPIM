import { api } from "@/api/client";
import { collect } from "@/api/collect";
import type { Warehouse } from "@/entities/document/types";
export function loadWarehouses(signal: AbortSignal) {
  return collect<Warehouse>(signal, (page) =>
    api.GET("/api/v1/warehouses/", {
      params: { query: { page, page_size: 100 } },
      signal: signal,
    }),
  );
}
