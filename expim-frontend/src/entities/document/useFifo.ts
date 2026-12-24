import { getFifo } from "@/entities/document/api";
import type { S } from "@/entities/document/types";
import { useEffect, useState } from "react";

export type FifoProps = {
  line: S["LineView"];
  close: () => void;
};

export function useFifo({ line }: FifoProps) {
  const [receipt, open] = useState("");
  const [data, show] = useState<S["Cost"][] | null>(null);
  const [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void getFifo(line.public_id, signal)
      .then((rows) => {
        if (!signal.aborted) show(rows);
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [line.public_id]);
  return { receipt, open, data, error };
}
