import { api } from "@/api/client";
import { collect } from "@/api/collect";
import type { S } from "./types";

export function getSourceDocument(
  id: string,
  receipt: boolean,
  signal: AbortSignal,
) {
  return api.GET(
    receipt ? "/api/v1/receipts/{public_id}/" : "/api/v1/sales/{public_id}/",
    { params: { path: { public_id: id } }, signal },
  );
}
export function getFifo(lineId: string, signal: AbortSignal) {
  return collect<S["Cost"]>(signal, (page) =>
    api.GET("/api/v1/finance/fifo/", {
      params: {
        query: {
          issue__line__public_id: lineId,
          page,
          page_size: 100,
        },
      },
      signal,
    }),
  );
}

export function getOperation(line: string, signal: AbortSignal) {
  return collect<S["JournalView"]>(signal, (page) =>
    api.GET("/api/v1/finance/", {
      signal,
      params: { query: { line__public_id: line, page, page_size: 100 } },
    }),
  );
}
