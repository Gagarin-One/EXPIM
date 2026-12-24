import { Tags } from "@/entities/product/Tags";
import type { ProductDataProps } from "@/entities/product/useProductData";
import { useProductData } from "@/entities/product/useProductData";
import { money } from "@/shared/format/money";
import { Pages } from "@/shared/ui/Pages";
import { Skeleton } from "@/shared/ui/Skeleton";

export function ProductData(props: ProductDataProps) {
  const { product, purchases, financial = true } = props;
  const { stockPage, stockGo, pricePage, priceGo, stocks, prices, error } =
    useProductData(props);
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
