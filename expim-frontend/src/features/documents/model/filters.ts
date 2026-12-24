import type { components } from "@/api/schema";
import type { Range } from "@/shared/period/types";

export type S = components["schemas"];

export type Filters = Range & {
  market: string;
  warehouse: string;
  sku: string[];
  search: string;
};

export const empty = {
  sku: [],
  market: "",
  warehouse: "",
  search: "",
  from: "",
  to: "",
};

export function initial(sale: boolean, params: string): Filters {
  const q = new URLSearchParams(params);
  return {
    from: q.get("from") || "",
    to: q.get("to") || "",
    market: sale ? q.get("saleMarket") || "" : "",
    warehouse: q.get("site") || "",
    sku: q.getAll("docSku"),
    search: q.get("term") || "",
  };
}
