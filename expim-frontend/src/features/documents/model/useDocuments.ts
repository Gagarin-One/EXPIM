import type { Doc, Warehouse } from "@/entities/document/types";
import { loadWarehouses } from "@/entities/warehouse/api";
import type { Filters, S } from "@/features/documents/model/filters";
import { empty, initial } from "@/features/documents/model/filters";
import { money } from "@/shared/format/money";
import { useRestore } from "@/shared/navigation/useRestore";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { listDocuments } from "../api/documents";

export type DocumentsProps = {
  sale: boolean;
  user: S["Identity"];
};

export function useDocuments({ sale, user }: DocumentsProps) {
  const params = useSearchParams().toString();
  const [filters, set] = useState(() => initial(sale, params));
  const [page, go] = useState(
    () => Number(new URLSearchParams(params).get("docsPage")) || 1,
  );
  const [version, reload] = useState(0);
  const [dialog, open] = useState<"new" | "filters" | null>(null);
  const [line, inspect] = useState<S["LineView"] | null>(null);
  const [sites, fill] = useState<Warehouse[] | null>(null);
  const [list, show] = useState<{ count: number; results: Doc[] } | null>(null);
  const [error, fail] = useState(false);
  const [notice, notify] = useState("");
  const fifo = sale && user.permissions.includes("access.financial");
  useEffect(() => {
    const c = new AbortController();
    void loadWarehouses(c.signal)
      .then((rows) => {
        if (!c.signal.aborted) fill(rows);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [version]);
  useEffect(() => {
    const c = new AbortController();
    const { from, to, market, warehouse, search, sku } = filters;
    const q = new URL(location.href);
    for (const [k, v] of Object.entries({
      from,
      to,
      saleMarket: market,
      site: warehouse,
      term: search,
      docsPage: page > 1 ? String(page) : "",
    })) {
      if (v) q.searchParams.set(k, v);
      else q.searchParams.delete(k);
    }
    q.searchParams.delete("docSku");
    sku.forEach((v) => q.searchParams.append("docSku", v));
    history.replaceState(null, "", q);
    void listDocuments(sale, filters, page, c.signal)
      .then(({ data }) => {
        if (!c.signal.aborted) {
          if (data) show(data);
          else fail(true);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [filters, page, sale, version]);
  function apply(f: Filters, n = 1) {
    open(null);
    show(null);
    fail(false);
    notify("");
    go(n);
    set(f);
    reload((v) => v + 1);
  }
  function save(doc: Doc, day: string) {
    const outside = !!(
      (filters.from && day < filters.from) ||
      (filters.to && day > filters.to)
    );
    apply({
      ...empty,
      from: outside ? day : filters.from,
      to: outside ? day : filters.to,
    });
    notify(
      (sale ? "Продажа проведена" : "Поступление проведено") +
        " · " +
        doc.lines[0].sku +
        " · " +
        money(doc.lines[0].amount) +
        (outside ? " · Показан день операции" : ""),
    );
  }
  const dateLabel = (v: string) => v.split("-").reverse().join(".");
  const label =
    [
      filters.from ? "с " + dateLabel(filters.from) : "",
      filters.to ? "по " + dateLabel(filters.to) : "",
    ]
      .filter(Boolean)
      .join(" ") || "Весь период";
  useRestore(!!list);
  const headers = [
    "Дата · МСК",
    "Товар · SKU",
    sale ? "Площадка" : "Поставщик",
    "Склад",
    "Кол-во",
    "Цена",
    "Сумма",
    ...(fifo ? ["Себестоимость"] : []),
  ];
  return {
    filters,
    page,
    dialog,
    open,
    line,
    inspect,
    sites,
    list,
    error,
    notice,
    fifo,
    apply,
    save,
    label,
    headers,
  };
}
