import type { components } from "@/api/schema";

export type S = components["schemas"];

export type Action =
  | { kind: "site" }
  | { kind: "move" | "reserve"; row: S["Stock"] }
  | { kind: "release" | "sell"; row: S["HoldView"] };

export const labels = {
  site: "Новый склад",
  move: "Перемещение",
  reserve: "Резервирование",
  release: "Снятие резерва",
  sell: "Продажа из резерва",
};

export const kinds = {
  own: "Собственный",
  marketplace: "Маркетплейс",
  transit: "В пути",
  quarantine: "Карантин",
};
