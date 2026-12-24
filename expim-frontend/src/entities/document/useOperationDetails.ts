import { getOperation } from "@/entities/document/api";
import type { S } from "@/entities/document/types";
import { useEffect, useState } from "react";

export type OperationDetailsProps = {
  line: string;
  focus?: string;
  close: () => void;
};

export function useOperationDetails({ line, focus }: OperationDetailsProps) {
  const [rows, show] = useState<S["JournalView"][] | null>(null);
  const [error, fail] = useState(false);
  const [opened, open] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void getOperation(line, signal)
      .then((r) => {
        if (!signal.aborted) show(r);
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [line]);
  const source = rows?.find((r) => r.public_id === focus) ?? rows?.[0];
  const receipt = source?.source_kind === "receipt";
  const id = receipt ? source.source_document : source?.sale;
  return { rows, error, opened, open, source, receipt, id };
}
