import type { S } from "@/entities/document/types";
import { searchVariants } from "@/entities/product/api";
import { useEffect, useState } from "react";

export type VariantPickerProps = { pick: (v: S["Variants"]) => void };

export function useVariantSearch() {
  const [search, find] = useState("");
  const [page, set] = useState(1);
  const [data, show] = useState<{
    results: S["Variants"][];
    count: number;
  } | null>(null);
  const [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void searchVariants(search, page, controller.signal)
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            show(data ?? null);
            fail(!data);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) fail(true);
        });
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, page]);
  return { search, find, page, set, data, show, error };
}
