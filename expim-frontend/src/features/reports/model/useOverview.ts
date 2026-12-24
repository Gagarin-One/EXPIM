import type { Product } from "@/entities/product/types";
import { useBridgeChart } from "@/features/reports/charts/useChart";
import { date } from "@/features/reports/model/format";
import type { Profit } from "@/features/reports/model/types";
import { useRestore } from "@/shared/navigation/useRestore";
import { initial } from "@/shared/period/initial";
import type { Range } from "@/shared/period/types";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { loadProfit } from "../api/loadProfit";
import { useBreakdown } from "./useBreakdown";
import { useReportDialog } from "./useReportDialog";

export type OverviewProps = {
  owner: string;
  product?: Product;
  purchases?: boolean;
  demo: boolean;
  inspect?: (
    expense: string,
    metric?: string,
    start?: string,
    end?: string,
  ) => void;
  finance: boolean;
};

export function useOverview({ owner, product, demo, finance }: OverviewProps) {
  const params = useSearchParams().toString();
  const path = usePathname();
  const [threshold, limit] = useState(() =>
    Math.max(0, Number(new URLSearchParams(params).get("minMargin")) || 0),
  );

  const [range, set] = useState(() => initial(demo, params));
  const [channel, selectChannel] = useState(() =>
    product
      ? (new URLSearchParams(params).get("source") ??
        new URLSearchParams(params).get("channel") ??
        "")
      : "",
  );
  const [financialMarket, setFinancialMarket] = useState(
    () => new URLSearchParams(params).get("scopeMarket") || "",
  );
  const market = finance
    ? financialMarket
    : product
      ? channel
      : path.endsWith("/ozon")
        ? "Ozon"
        : path.endsWith("/wb")
          ? "WB"
          : "";
  const [skus, filter] = useState(() =>
    new URLSearchParams(params)
      .getAll("sku")
      .filter((s) => !product || product.articles.some((a) => a.sku === s)),
  );

  const [line, openLine] = useState("");
  const [page, go] = useState(
    () => Number(new URLSearchParams(params).get("reportPage")) || 1,
  );
  const dialogState = useReportDialog(skus);
  const chart = useBridgeChart(owner);
  function navigate(m: string) {
    selectChannel(m);
    go(1);
    refresh();
  }
  function marketURL(m: string) {
    const q = new URLSearchParams(params);
    q.delete("reportPage");
    return (m ? "/analytics/marketplaces/" + m.toLowerCase() : "/") + "?" + q;
  }

  const [attempt, retry] = useState(0);
  const [report, show] = useState<Profit | null>(null);
  const [error, fail] = useState(false);
  function refresh() {
    show(null);
    fail(false);
    retry((n) => n + 1);
  }
  function apply(r: Range, selected: string[]) {
    filter(selected);
    go(1);
    set(r);
    refresh();
  }
  useEffect(() => {
    const url = new URL(location.href);
    if (threshold) url.searchParams.set("minMargin", String(threshold));
    else url.searchParams.delete("minMargin");
    if (page > 1) url.searchParams.set("reportPage", String(page));
    else url.searchParams.delete("reportPage");
    url.searchParams.delete("market");
    if (product) url.searchParams.set("source", market);
    else url.searchParams.delete("source");
    url.searchParams.delete("sku");
    skus.forEach((v) => url.searchParams.append("sku", v));
    for (const [k, v] of Object.entries(range)) url.searchParams.set(k, v);
    history.replaceState(null, "", url);
    const controller = new AbortController();
    void loadProfit(
      range,
      market,
      product?.public_id,
      skus,
      page,
      controller.signal,
    )
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          if (data) show(data);
          else fail(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [range, market, attempt, skus, page, threshold, product]);
  useRestore(!!report);
  const scope = useMemo(
    () => ({
      start: range.from || undefined,
      end: range.to || undefined,
      sku: skus,
      line__document__cabinet__market: market || undefined,
      line__variant__product__public_id: product?.public_id,
    }),
    [range, skus, market, product],
  );
  const breakdown = useBreakdown(report);
  function clearMarket() {
    const u = new URL(location.href);
    u.searchParams.delete("scopeMarket");
    history.replaceState(null, "", u);
    setFinancialMarket("");
    refresh();
  }
  const stockLabel = range.to
    ? "Остатки на " +
      range.to.split("-").reverse().join(".") +
      (market ? " · все склады" : "")
    : product
      ? "Остатки на конец периода"
      : market
        ? "Остатки · все склады"
        : "Остатки";
  const period =
    range.from && range.to
      ? date(range.from) + " — " + date(range.to)
      : range.from
        ? "С " + date(range.from)
        : range.to
          ? "До " + date(range.to)
          : "Весь период";
  return {
    toolbar: {
      dialogState,
      threshold,
      limit,
      range,
      clearMarket,
      market,
      skus,
      navigate,
      marketURL,
      apply,
      period,
    },
    line,
    openLine,
    page,
    go,
    chart,
    report,
    error,
    refresh,
    scope,
    stockLabel,
    breakdown,
  };
}
