import { titles } from "@/features/finance/model/register";
import { remember } from "@/shared/navigation/routes";
import { useSearchParams } from "next/navigation";

export type FinanceProps = {
  owner: string;
  demo: boolean;
};

export function useFinanceTabs() {
  const params = useSearchParams();
  const tab = titles.find((t) => t === params.get("view")) ?? "Отчёт";
  const link = {
    expense: params.get("expense") || "",
    account: params.get("account") || "",
  };
  function select(t: string, fields: Record<string, string> = {}) {
    const url = new URL(location.href);
    if (tab === "Отчёт") remember();
    if (t === "Отчёт") url.searchParams.delete("view");
    else url.searchParams.set("view", t);
    for (const [k, v] of Object.entries(fields)) {
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    }
    history.pushState(null, "", url);
    if (t !== "Отчёт") window.scrollTo(0, 0);
  }
  function journal(
    expense = "",
    metric = "",
    start = "",
    end = "",
    account = "",
  ) {
    select("Проводки", {
      expense,
      account,
      metric: expense ? "" : metric,
      jStart: start,
      jEnd: end,
      jPage: "",
      jSku: "",
      jCustom: "",
    });
  }
  return { tab, link, select, journal };
}
