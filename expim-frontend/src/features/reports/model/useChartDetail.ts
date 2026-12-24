import { loadDetail } from "@/features/reports/api/loadDetail";
import type { Journal, Scope, Slice } from "@/features/reports/model/detail";
import { useEffect, useState } from "react";

export type ChartDetailProps = {
  slice: Slice;
  scope: Scope;
  caption: string;
  close: () => void;
  journal?: () => void;
};

export function useChartDetail({ slice, scope }: ChartDetailProps) {
  const [page, go] = useState(1);
  const [selected, focus] = useState<Journal["results"][number] | null>(null);
  const [data, show] = useState<Journal | null>(null);
  const [error, fail] = useState(false);
  const [version, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void loadDetail(slice, scope, page, signal)
      .then(({ data }) => {
        if (!signal.aborted) {
          if (data) show(data);
          else fail(true);
        }
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [scope, slice, page, version]);
  return { page, go, selected, focus, data, show, error, fail, retry };
}
