import { Picker } from "@/entities/product/Picker";
import { ProductLink } from "@/entities/product/ProductLink";
import { Tags } from "@/entities/product/Tags";
import { useCatalog } from "@/features/catalog/model/useCatalog";
import { Pages } from "@/shared/ui/Pages";
import { Skeleton } from "@/shared/ui/Skeleton";
import { ChevronRight, Search } from "lucide-react";

export function Catalog() {
  const {
    params,
    search,
    find,
    sku,
    setSku,
    market,
    select,
    page,
    data,
    error,
    change,
  } = useCatalog();
  return (
    <>
      <header>
        <h1>Товары</h1>
        <small>
          Найдено ·{" "}
          {data ? (
            data.count
          ) : (
            <span className="skCount" aria-label="Загрузка" />
          )}
        </small>
      </header>
      <section className="panel">
        {params.has("allArticles") && !sku && (
          <small>Показаны все SKU. Здесь можно выбрать один артикул.</small>
        )}
        <div className="catalogSearch">
          <label>
            <Search size={18} />
            <input
              aria-label="Поиск товаров"
              type="search"
              placeholder="Товар, бренд или ID"
              value={search}
              onChange={(e) => {
                find(e.target.value);
                change();
              }}
            />
          </label>
          <Picker
            value={sku ? [sku] : []}
            onChange={(v) => {
              setSku(v[0] ?? "");
              change();
            }}
          />
          <select
            aria-label="Площадка"
            value={market}
            onChange={(e) => {
              select(e.target.value);
              change();
            }}
          >
            <option value="">Все площадки</option>
            <option>Ozon</option>
            <option>WB</option>
          </select>
          {(search || market || sku) && (
            <button
              onClick={() => {
                find("");
                setSku("");
                select("");
                change();
              }}
            >
              Сбросить
            </button>
          )}
        </div>
        {error ? (
          <p role="alert">Не удалось загрузить каталог</p>
        ) : !data ? (
          <Skeleton shape="catalog" />
        ) : (
          <>
            {data.results.map((p) => (
              <ProductLink
                id={p.public_id}
                key={p.public_id}
                className="catalogItem"
              >
                {" "}
                <span>
                  <b>{p.name}</b>
                  <small>
                    {[p.brand_name, p.category_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                <Tags product={p} />
                <ChevronRight size={18} />
              </ProductLink>
            ))}
            {!data.count && <p>По этим условиям товаров нет</p>}
            <Pages page={page} count={data.count} go={change} />
          </>
        )}
      </section>
    </>
  );
}
