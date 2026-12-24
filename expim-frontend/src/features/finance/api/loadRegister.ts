import { api } from "@/api/client";
import type { Result, Schema } from "@/features/finance/model/register";
import { columns } from "@/features/finance/model/register";

export type RegisterFilter = {
  from: string;
  to: string;
  metric: string;
  expense: string;
  account: string;
  sku: string[];
  category: Schema["CategoryEnum"] | "";
  ordering: string;
};
export async function loadRegister(
  tab: keyof typeof columns,
  filter: RegisterFilter,
  page: number,
  scopeMarket: string,
  signal: AbortSignal,
): Promise<Result> {
  const { from, to, account, expense, sku, category, ordering } = filter;
  const response =
    tab === "Проводки"
      ? await api.GET("/api/v1/finance/", {
          signal,
          params: {
            query: {
              page,
              start: from || undefined,
              end: to || undefined,
              account: account || undefined,
              metric: filter.metric || undefined,
              line__document__cabinet__market: scopeMarket || undefined,
              expense: expense || undefined,
              sku,
            },
          },
        })
      : tab === "План счетов"
        ? await api.GET("/api/v1/finance/accounts/", {
            signal,
            params: { query: { page, category: category || undefined } },
          })
        : await api.GET("/api/v1/finance/periods/", {
            signal,
            params: { query: { page, ordering } },
          });
  if (!response.data) throw Error();
  return response.data;
}
