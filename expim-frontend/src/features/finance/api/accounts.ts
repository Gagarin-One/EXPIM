import { api } from "@/api/client";
import { collect } from "@/api/collect";
import type { Account } from "../model/accounts";
export async function loadAccounts(signal: AbortSignal) {
  const accounts = await collect<Account>(signal, (page) =>
    api.GET("/api/v1/finance/accounts/", {
      signal,
      params: { query: { page } },
    }),
  );
  return accounts.filter((account) => !account.group);
}
