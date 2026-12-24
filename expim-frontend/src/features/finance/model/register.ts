import type { components } from "@/api/schema";

export type Schema = components["schemas"];

export type Result =
  | Schema["PaginatedJournalViewList"]
  | Schema["PaginatedAccountViewList"]
  | Schema["PaginatedClosedList"];

export const titles = ["Отчёт", "Проводки", "План счетов", "Периоды"] as const;

export const categories = {
  asset: "Активы",
  liability: "Обязательства",
  equity: "Капитал",
  revenue: "Выручка",
  cogs: "Себестоимость",
  expense: "Расходы",
};

export const columns = {
  Проводки: ["Дата", "Документ", "Дебет", "Кредит", "Сумма"],
  "План счетов": ["Код", "Счёт", "Категория", "Группа", "Статус"],
  Периоды: ["Закрыто по", "Ответственный", "Выручка", "Расходы", "Прибыль"],
};

export const date = (v: string) => v.split("-").reverse().join(".");
