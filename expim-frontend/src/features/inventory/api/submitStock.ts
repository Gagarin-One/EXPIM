import { api } from "@/api/client";
import { type Action, kinds } from "../model/actions";
export async function submitStock(
  action: Action,
  field: (name: string) => string,
  shared: { warehouse: string; quantity: number; at: string },
  key: string,
) {
  const params = { header: { "Idempotency-Key": key } };
  switch (action.kind) {
    case "site":
      return api.POST("/api/v1/warehouses/", {
        params,
        body: {
          code: field("code"),
          kind: field("kind") as keyof typeof kinds,
        },
      });

    case "move":
      return api.POST("/api/v1/inventory/transfers/", {
        params,
        body: {
          ...shared,
          variant: action.row.variant,
          destination: field("destination"),
        },
      });

    case "reserve":
      return api.POST("/api/v1/inventory/reservations/", {
        params,
        body: { ...shared, variant: action.row.variant },
      });

    case "release":
      return api.POST("/api/v1/inventory/releases/", {
        params,
        body: { ...shared, original: action.row.public_id },
      });

    default:
      return;
  }
}
