import type { Product } from "@/entities/product/types";

export function Tags({ product }: { product: Product }) {
  return (
    <div className="articleTags">
      {product.articles.map((a) => (
        <div key={a.sku}>
          <strong>SKU {a.sku}</strong>
          {a.listings.map((l, i) => (
            <span key={i}>
              {l.market} · {l.external_id}
            </span>
          ))}
        </div>
      ))}
      {!product.articles.length && <small>Нет артикулов</small>}
    </div>
  );
}
