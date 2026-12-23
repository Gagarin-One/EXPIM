import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { ProductLink, useRestore } from "./routes";
import { Picker } from "./picker";
import Skeleton from "./skeleton";
import { useEffect, useState } from "react";
import { ChevronRight, Search } from "lucide-react";

import { api } from "../api/client";
import type { components } from "../api/schema";
import { ProductSkeleton } from "./report-skeleton";
import Overview, { initial } from "./overview";
import { Pages, Tags, ProductData } from "./product-data";
import { PeriodFields, type Range } from "./period";
type S = components["schemas"];
export type Product = S["Products"];
type User = S["Identity"];

export function Catalog() {
  const params = useSearchParams();
  const [search, find] = useState(params.get("q") || "");
  const [sku, setSku] = useState(params.get("catalogSku") || "");
  const [market, select] = useState(
    params.get("channel") || params.get("source") || "",
  );
  const [page, go] = useState(() =>
    Math.max(1, Number(params.get("catalogPage")) || 1),
  );
  const [data, show] = useState<{ count: number; results: Product[] } | null>(
    null,
  );
  const [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(location.href);
    url.searchParams.delete("source");
    for (const [key, value] of Object.entries({
      q: search,
      catalogSku: sku,
      channel: market,
      catalogPage: page > 1 ? String(page) : "",
    })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null, "", url);
    const timer = setTimeout(() => {
      void api
        .GET("/api/v1/products/", {
          params: {
            query: {
              search,
              variant__sku: sku || undefined,
              variant__listing__cabinet__market: market || undefined,
              page,
            },
          },
          signal: controller.signal,
        })
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            show(data ?? null);
            fail(!data);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) fail(true);
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, market, page, sku]);
  useRestore(!!data);
  function change(n = 1) {
    go(n);
    show(null);
    fail(false);
  }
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

export function ProductScreen({
  id,
  user,
  back,
}: {
  id: string;
  user: User;
  back: { url: string; name: string };
}) {
  const [item, show] = useState<Product | null>(null);
  const [error, fail] = useState(false);
  const [range, set] = useState<Range>({ from: "", to: "" });
  useEffect(() => {
    const controller = new AbortController();
    void api
      .GET("/api/v1/products/{public_id}/", {
        params: { path: { public_id: id } },
        signal: controller.signal,
      })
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
  return (
    <>
      <div className="filters">
        <Link href={back.url}>← {back.name}</Link>
      </div>
      {error ? (
        <p role="alert">Товар недоступен</p>
      ) : !item ? (
        <ProductSkeleton
          owner={user.username}
          finance={finance}
          {...initial(user.demo)}
        />
      ) : finance ? (
        <Overview
          owner={user.username}
          demo={user.demo}
          finance={false}
          product={item}
          purchases={purchases}
        />
      ) : (
        <>
          <h1>{item.name}</h1>
          <Tags product={item} />
          {purchases && (
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                set({ from: String(f.get("from")), to: String(f.get("to")) });
              }}
            >
              <PeriodFields initial={range} demo={user.demo} />
              <button>Применить</button>
            </form>
          )}
          <ProductData
            key={JSON.stringify(range)}
            product={item}
            range={range}
            skus={[]}
            purchases={purchases}
            financial={false}
          />
        </>
      )}
    </>
  );
}
