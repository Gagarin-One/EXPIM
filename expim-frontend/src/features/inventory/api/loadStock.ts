import { api } from "@/api/client";
import { loadWarehouses } from "@/entities/warehouse/api";
import type { Tab } from "@/features/inventory/model/stock";
import { initial } from "@/features/inventory/model/stock";

export async function loadStock(
  tab: Tab,
  page: number,
  { search, sku, site, kind, from, to }: ReturnType<typeof initial>,
  signal: AbortSignal,
) {
  const query = {
    page,
    search,
    sku: sku || undefined,
    warehouse: site || undefined,
  };
  const filter = { search, warehouse__public_id: site || undefined };
  const [rows, totals, places] = await Promise.all([
    tab === "stock"
      ? api.GET("/api/v1/inventory/", {
          params: {
            query: { ...filter, page, variant__sku: sku || undefined },
          },
          signal,
        })
      : tab === "lots"
        ? api.GET("/api/v1/inventory/lots/", { params: { query }, signal })
        : tab === "holds"
          ? api.GET("/api/v1/inventory/holds/", {
              params: { query },
              signal,
            })
          : api.GET("/api/v1/inventory/movements/", {
              params: {
                query: {
                  ...filter,
                  line__variant__sku: sku || undefined,
                  page,
                  kind: kind || undefined,
                  start: from ? from + "T00:00:00+03:00" : undefined,
                  end: to ? to + "T23:59:59.999999+03:00" : undefined,
                },
              },
              signal,
            }),
    api.GET("/api/v1/inventory/summary/", {
      params: { query: { ...filter, article: sku ? [sku] : undefined } },
      signal,
    }),
    loadWarehouses(signal),
  ]);
  if (!rows.data || !totals.data) throw Error();
  return { rows: rows.data, summary: totals.data, places };
}
