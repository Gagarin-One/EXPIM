import { getProduct } from "@/features/catalog/api/products";
import type { Product, User } from "@/features/catalog/model/types";
import type { Range } from "@/shared/period/types";
import { useEffect, useState } from "react";

export type ProductScreenProps = {
  id: string;
  user: User;
  back: { url: string; name: string };
};

export function useProduct({ id, user }: ProductScreenProps) {
  const [item, show] = useState<Product | null>(null);
  const [error, fail] = useState(false);
  const [range, set] = useState<Range>({ from: "", to: "" });
  useEffect(() => {
    const controller = new AbortController();
    void getProduct(id, controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          show(data ?? null);
          fail(!data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [id]);

  const finance = user.permissions.includes("access.financial");
  const purchases = user.permissions.includes("access.purchases");
  return { item, error, range, set, finance, purchases };
}
