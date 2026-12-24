import { getSourceDocument } from "@/entities/document/api";
import type { Doc, S } from "@/entities/document/types";
import { useEffect, useState } from "react";

export type SourceDocumentProps = {
  id: string;
  receipt?: boolean;
  close: () => void;
};

export function useSourceDocument({
  id,
  receipt = false,
}: SourceDocumentProps) {
  const [doc, show] = useState<Doc | null>(null);
  const [error, fail] = useState(false);
  const [line, inspect] = useState<S["LineView"] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void getSourceDocument(id, receipt, signal)
      .then(({ data }) => {
        if (signal.aborted) return;
        if (data) show(data);
        else fail(true);
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [id, receipt]);
  return { doc, error, line, inspect };
}
