import type { Result, Schema } from "@/features/finance/model/register";
import { columns } from "@/features/finance/model/register";
import { initial } from "@/shared/period/initial";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { loadRegister, type RegisterFilter } from "../api/loadRegister";

export type RegisterProps = {
  tab: keyof typeof columns;
  demo: boolean;
  link: { expense: string; account: string };
  inspect: (code: string) => void;
};

export function useRegister({ tab, demo, link }: RegisterProps) {
  const q = useSearchParams();
  const isJournal = tab === "Проводки";
  const prefix = isJournal ? "j" : tab === "План счетов" ? "a" : "p";
  const scopeMarket = q.get("scopeMarket") || "";
  const period = initial(demo, q.toString());
  const [collapsed, collapse] = useState(false);
  const [filter, apply] = useState<RegisterFilter>(() => ({
    from: q.get("jStart") ?? period.from,
    to: q.get("jEnd") ?? period.to,
    metric: q.get("metric") || "",
    ...link,
    sku: q.getAll(q.has("jCustom") ? "jSku" : "sku"),
    category: (q.get("category") || "") as Schema["CategoryEnum"] | "",
    ordering: q.get("ordering") || "-through",
  }));
  const [page, go] = useState(() => Number(q.get(prefix + "Page")) || 1);
  const [entry, showEntry] = useState<Schema["JournalView"] | null>(null);
  const [closing, open] = useState(false);
  const [data, set] = useState<Result | null>(null);
  const [failed, fail] = useState(false);
  function refresh(next = filter, n = 1) {
    const u = new URL(location.href);
    const record = (k: string, v: string) => {
      if (v) u.searchParams.set(k, v);
      else u.searchParams.delete(k);
    };
    record(prefix + "Page", n > 1 ? String(n) : "");
    if (isJournal) {
      u.searchParams.set("jStart", next.from);
      u.searchParams.set("jEnd", next.to);
      for (const key of ["account", "expense", "metric"] as const)
        record(key, next[key]);
      record("jCustom", "1");
      u.searchParams.delete("jSku");
      next.sku.forEach((v) => u.searchParams.append("jSku", v));
    } else if (tab === "План счетов") record("category", next.category);
    else record("ordering", next.ordering);
    history.replaceState(null, "", u);
    go(n);
    apply({ ...next });
    set(null);
    fail(false);
  }
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      const rows = await loadRegister(tab, filter, page, scopeMarket, signal);
      if (!signal.aborted) set(rows);
    }
    void load().catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [tab, page, filter, scopeMarket]);
  const labels = columns[tab];
  return {
    scopeMarket,
    collapsed,
    collapse,
    filter,
    page,
    entry,
    showEntry,
    closing,
    open,
    data,
    failed,
    refresh,
    labels,
  };
}
