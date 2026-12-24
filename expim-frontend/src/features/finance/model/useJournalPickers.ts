import type { Account } from "@/features/finance/model/accounts";
import { useEffect, useState } from "react";
import { loadAccounts } from "../api/accounts";

export type JournalPickersProps = {
  account: string;
  expense: string;
  sku: string[];
};

export function useJournalPickers({ expense }: JournalPickersProps) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      const rows = await loadAccounts(signal);
      if (!signal.aborted) setAccounts(rows);
    }
    void load().catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [attempt]);
  const names = [
    ...new Set(
      accounts.filter((a) => a.category === "expense").map((a) => a.title),
    ),
  ].sort((a, b) => a.localeCompare(b, "ru"));
  const [article, setArticle] = useState(expense);
  return { accounts, failed, fail, attempt, retry, names, article, setArticle };
}
