import { searchProducts } from "@/features/catalog/api/products";
import type { Product } from "@/features/catalog/model/types";
import { useRestore } from "@/shared/navigation/useRestore";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function useCatalog() {
  const params = useSearchParams();
  const [search, find] = useState(params.get("q") || "");
  const [sku, setSku] = useState(params.get("catalogSku") || "");
  const [market, select] = useState(
    params.get("channel") || params.get("source") || "",
  );
  const [page, go] = useState(() =>
    Math.max(1, Number(params.get("catalogPage")) || 1),
  );
  const [data, show] = useState<{ count: number; results: Product[] } | null>(
    null,
  );
  const [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(location.href);
    url.searchParams.delete("source");
    for (const [key, value] of Object.entries({
      q: search,
      catalogSku: sku,
      channel: market,
      catalogPage: page > 1 ? String(page) : "",
    })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null, "", url);
    const timer = setTimeout(() => {
      void searchProducts(search, sku, market, page, controller.signal)
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            show(data ?? null);
            fail(!data);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) fail(true);
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, market, page, sku]);
  useRestore(!!data);
  function change(n = 1) {
    go(n);
    show(null);
    fail(false);
  }
  return {
    params,
    search,
    find,
    sku,
    setSku,
    market,
    select,
    page,
    data,
    error,
    change,
  };
}
