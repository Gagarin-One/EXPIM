import type { Warehouse } from "@/entities/document/types";
import type { Action } from "@/features/inventory/model/actions";
import type { Row, S, Tab } from "@/features/inventory/model/stock";
import { initial, names, tabs } from "@/features/inventory/model/stock";
import { useRestore } from "@/shared/navigation/useRestore";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { loadStock } from "../api/loadStock";

export type InventoryProps = { user: S["Identity"] };

export function useInventory({ user }: InventoryProps) {
  const params = useSearchParams().toString();
  const can = (p: string) => user.permissions.includes("access." + p);
  const financial = can("financial"),
    write = can("stock_write");
  const [tab, select] = useState<Tab>(() => {
    const key = new URLSearchParams(params).get("tab") || "";
    return Object.hasOwn(tabs, key) ? (key as Tab) : "stock";
  });
  const [filters, set] = useState(() => initial(params));
  const [page, go] = useState(
    () => Number(new URLSearchParams(params).get("stockPage")) || 1,
  );
  const [version, reload] = useState(0);
  const [sites, fill] = useState<Warehouse[]>([]);
  const [summary, count] = useState<S["StockSummary"] | null>(null);
  const [data, show] = useState<{ count: number; results: Row[] } | null>(null);
  const [error, fail] = useState(false);
  const [action, open] = useState<Action | null>(null);
  const [notice, notify] = useState("");
  const [editing, edit] = useState(false);
  const { site, search, sku, kind, from, to } = filters;
  function change(t = tab, f = filters, n = 1) {
    notify("");
    edit(false);
    select(t);
    set(f);
    go(n);
    show(null);
    count(null);
    fail(false);
    reload((v) => v + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const url = new URL(location.href);
    for (const [k, v] of Object.entries({
      tab,
      stockPage: page > 1 ? String(page) : "",
      stockSite: site,
      stockSearch: search,
      stockSku: sku,
      movement: kind,
      start: from,
      end: to,
    })) {
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    }
    history.replaceState(null, "", url);
    async function load() {
      const { rows, summary, places } = await loadStock(
        tab,
        page,
        { search, sku, site, kind, from, to },
        signal,
      );
      if (!signal.aborted) {
        show(rows);
        count(summary);
        fill(places);
      }
    }
    void load().catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [tab, page, version, search, sku, site, kind, from, to]);
  const labels =
    tab === "stock"
      ? [
          "Остаток",
          "Резерв",
          "Доступно",
          ...(financial ? ["Стоимость"] : []),
          ...(write ? ["Действия"] : []),
        ]
      : tab === "lots"
        ? [
            "Закупка",
            "На складе с",
            "Поступило",
            "Осталось",
            ...(financial ? ["Цена за шт."] : []),
          ]
        : tab === "holds"
          ? ["Создан", "Было", "В резерве", ...(write ? ["Действия"] : [])]
          : ["Дата · МСК", "Операция", "Движение", "Резерв"];
  useRestore(!!data);
  const sourceDate = new URLSearchParams(params).get("asOf");
  const active = [
    sku && "SKU " + sku,
    search,
    sites.find((s) => s.public_id === site)?.code,
    ...(tab === "moves"
      ? [names[kind], from && "с " + from, to && "по " + to]
      : []),
  ].filter(Boolean);
  return {
    params,
    can,
    financial,
    write,
    tab,
    filters,
    page,
    sites,
    summary,
    data,
    error,
    action,
    open,
    notice,
    notify,
    editing,
    edit,
    site,
    search,
    sku,
    kind,
    change,
    labels,
    sourceDate,
    active,
  };
}
