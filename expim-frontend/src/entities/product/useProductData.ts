import { productStock, purchasePrices } from "@/entities/product/api";
import type { Product, S } from "@/entities/product/types";
import type { Range } from "@/shared/period/types";
import { useEffect, useState } from "react";

export type ProductDataProps = {
  product: Product;
  range: Range;
  skus: string[];
  purchases: boolean;
  financial?: boolean;
};

export function useProductData({
  product,
  range,
  skus,
  purchases,
}: ProductDataProps) {
  const [stockPage, stockGo] = useState(1);
  const [pricePage, priceGo] = useState(1);
  const [stocks, setStock] = useState<{
    results: S["Stock"][];
    count: number;
  } | null>(null);
  const [prices, setPrice] = useState<{
    results: S["PurchasePrice"][];
    count: number;
  } | null>(null);
  const [error, fail] = useState(false);
  const id = product.public_id;
  const selection = JSON.stringify(skus);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const article: string[] = JSON.parse(selection);
    async function load() {
      const { data } = await productStock(id, article, stockPage, signal);
      if (!data) throw Error();
      if (!signal.aborted) setStock(data);
      if (!purchases) return;
      const result = await purchasePrices(
        id,
        article,
        pricePage,
        { from: range.from, to: range.to },
        signal,
      );
      if (!result.data) throw Error();
      if (!signal.aborted) setPrice(result.data);
    }
    void load().catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [id, selection, pricePage, stockPage, range.from, range.to, purchases]);
  return { stockPage, stockGo, pricePage, priceGo, stocks, prices, error };
}
