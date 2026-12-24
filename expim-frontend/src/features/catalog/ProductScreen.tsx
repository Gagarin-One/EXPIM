import { ProductData } from "@/entities/product/ProductData";
import { Tags } from "@/entities/product/Tags";
import type { ProductScreenProps } from "@/features/catalog/model/useProduct";
import { useProduct } from "@/features/catalog/model/useProduct";
import { Overview, ProductSkeleton } from "@/features/reports";
import { initial } from "@/shared/period/initial";
import { PeriodFields } from "@/shared/period/PeriodFields";
import Link from "next/link";

export function ProductScreen(props: ProductScreenProps) {
  const { user, back } = props;
  const { item, error, range, set, finance, purchases } = useProduct(props);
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
