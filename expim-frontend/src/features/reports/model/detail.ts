import type { components } from "@/api/schema";

export type Journal = components["schemas"]["PaginatedJournalViewList"];

export type Slice = {
  name: string;
  value: string;
  metric: "gross" | "profit" | "revenue" | "cogs" | "expense";
  expense?: string;
  day?: string;
  until?: string;
};

export type Scope = {
  start?: string;
  end?: string;
  sku: string[];
  line__document__cabinet__market?: string;
  line__variant__product__public_id?: string;
};
