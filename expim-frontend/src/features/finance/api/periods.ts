import { api } from "@/api/client";

export function closePeriod(through: string, key: string) {
  return api.POST("/api/v1/finance/periods/", {
    params: { header: { "Idempotency-Key": key } },
    body: { through },
  });
}
