import Skeleton from "./skeleton";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { components } from "../api/schema";
import type { Range } from "./period";
import { money } from "./analytics";
type S = components["schemas"];
export type Product = S["Products"];
export function Pages({
  page,
  count,
  go,
}: {
  page: number;
  count: number;
  go: (page: number) => void;
}) {
  return count > 25 ? (
    <div className="row">
      <button disabled={page <= 1} onClick={() => go(page - 1)}>
        Назад
      </button>
      {page} / {Math.ceil(count / 25)}
      <button disabled={page * 25 >= count} onClick={() => go(page + 1)}>
        Далее
      </button>
    </div>
  ) : null;
}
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
export function ProductData({
  product,
  range,
  skus,
  purchases,
  financial = true,
}: {
  product: Product;
  range: Range;
  skus: string[];
  purchases: boolean;
  financial?: boolean;
}) {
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
      const { data } = await api.GET("/api/v1/inventory/", {
        params: {
          query: { variant__product__public_id: id, article, page: stockPage },
        },
        signal,
      });
      if (!data) throw Error();
      if (!signal.aborted) setStock(data);
      if (!purchases) return;
      const result = await api.GET("/api/v1/purchase-prices/", {
        params: {
          query: {
            product: id,
            page: pricePage,
            article,
            start: range.from ? range.from + "T00:00:00+03:00" : undefined,
            end: range.to ? range.to + "T23:59:59.999999+03:00" : undefined,
          },
        },
        signal,
      });
      if (!result.data) throw Error();
      if (!signal.aborted) setPrice(result.data);
    }
    void load().catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [id, selection, pricePage, stockPage, range.from, range.to, purchases]);
  if (error)
    return <p role="alert">Не удалось получить данные склада или закупок</p>;
  return (
    <>
      {financial && (
        <section className="panel">
          <h2>Карточки маркетплейсов</h2>
          <Tags product={product} />
        </section>
      )}
      <div className="productPanels">
        <section className="panel">
          <h2>Остатки сейчас</h2>
          {!stocks ? (
            <Skeleton shape="compact" />
          ) : (
            <>
              {stocks.results.map((s) => (
                <div className="productLine" key={s.variant + s.warehouse}>
                  <div>
                    {s.sku} · {s.warehouse_code}
                    <small>
                      Доступно {s.available} · Резерв {s.reserved}
                    </small>
                  </div>
                  <div>
                    {s.quantity} шт.
                    {financial && s.value != null && (
                      <small>{money(s.value)}</small>
                    )}
                  </div>
                </div>
              ))}
              {!stocks.count && "Остатков нет"}
              <Pages page={stockPage} go={stockGo} count={stocks.count} />
            </>
          )}
        </section>
        {purchases && (
          <section className="panel">
            <h2>История закупочных цен</h2>
            {!prices ? (
              <Skeleton shape="compact" />
            ) : (
              <>
                {prices.results.map((r) => (
                  <div className="productLine" key={r.public_id}>
                    <div>
                      {new Date(r.at).toLocaleDateString("ru-RU", {
                        timeZone: "Europe/Moscow",
                      })}
                      <small>
                        {r.sku} · {r.warehouse}
                      </small>
                    </div>
                    <div>
                      <b>{r.unit_price ? money(r.unit_price) : "—"} / шт.</b>
                      <small>{r.quantity} шт.</small>
                    </div>
                  </div>
                ))}
                {!prices.count && "За период поступлений нет"}
                <Pages page={pricePage} go={priceGo} count={prices.count} />
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}
