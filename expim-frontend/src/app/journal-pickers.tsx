import { Picker } from "./picker";
import { useEffect, useState } from "react";

import { api } from "../api/client";
import type { components } from "../api/schema";
type Account = components["schemas"]["AccountView"];

export function JournalPickers({
  account,
  expense,
  sku,
}: {
  account: string;
  expense: string;
  sku: string[];
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      const rows: Account[] = [];
      for (let page = 1; !signal.aborted; page++) {
        const { data } = await api.GET("/api/v1/finance/accounts/", {
          signal,
          params: { query: { page } },
        });
        if (!data) throw Error();
        rows.push(...data.results.filter((a) => !a.group));
        if (!data.next) break;
      }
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
  return (
    <>
      <div>
        <label>
          Статья расхода
          <select
            name="expense"
            value={article}
            onChange={(e) => setArticle(e.target.value)}
          >
            <option value="">Все статьи</option>
            {article && !names.includes(article) && <option>{article}</option>}
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {failed && (
          <button
            type="button"
            onClick={() => {
              fail(false);
              retry(attempt + 1);
            }}
          >
            Повторить загрузку счетов
          </button>
        )}
      </div>
      <Picker
        options={accounts}
        label="Код счёта"
        name="account"
        all="Все счета"
        initial={account ? [account] : []}
      />
      <Picker multi initial={sku} />
    </>
  );
}
