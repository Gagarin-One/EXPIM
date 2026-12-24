import type { components } from "@/api/schema";

export type S = components["schemas"];

export type Row = S["Stock"] | S["LayerView"] | S["HoldView"] | S["Move"];

export const tabs = {
  stock: "Остатки",
  lots: "Партии FIFO",
  holds: "Резервы",
  moves: "Движения",
};

export type Tab = keyof typeof tabs;

export const names: Record<string, string> = {
  receipt: "Поступление",
  sale: "Продажа",
  return: "Возврат",
  transfer: "Перемещение",
  reserve: "Резерв",
  release: "Снятие резерва",
  cancel: "Сторно",
};

export const empty = {
  sku: "",
  search: "",
  site: "",
  kind: "",
  from: "",
  to: "",
};

export function initial(params: string) {
  const q = new URLSearchParams(params);
  return {
    sku: q.get("stockSku") || "",
    search: q.get("stockSearch") || "",
    site: q.get("stockSite") || "",
    kind: q.get("movement") || "",
    from: q.get("start") || "",
    to: q.get("end") || "",
  };
}
