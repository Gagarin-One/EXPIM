import { api } from "@/api/client";
import type { Scope, Slice } from "../model/detail";
export function loadDetail(
  slice: Slice,
  scope: Scope,
  page: number,
  signal: AbortSignal,
) {
  return api.GET("/api/v1/finance/", {
    signal,
    params: {
      query: {
        ...scope,
        start: slice.day ?? scope.start,
        end: slice.until ?? slice.day ?? scope.end,
        metric: slice.metric,
        expense: slice.expense,
        page,
      },
    },
  });
}
