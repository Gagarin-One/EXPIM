import type { VariantPickerProps } from "@/features/documents/model/useVariantSearch";
import { useVariantSearch } from "@/features/documents/model/useVariantSearch";
import { Pages } from "@/shared/ui/Pages";
import { Skeleton } from "@/shared/ui/Skeleton";

export function VariantPicker(props: VariantPickerProps) {
  const { pick } = props;
  const { search, find, page, set, data, show, error } = useVariantSearch();
  return (
    <section>
      <label>
        Поиск товара
        <input
          type="search"
          value={search}
          placeholder="SKU, название или ID карточки"
          onChange={(e) => {
            show(null);
            set(1);
            find(e.target.value);
          }}
        />
      </label>
      <div className="variantList">
        {error ? (
          "Не удалось загрузить товары"
        ) : !data ? (
          <Skeleton shape="compact" />
        ) : !data.count ? (
          "Товары не найдены"
        ) : (
          data.results.map((v) => (
            <button
              type="button"
              className="line"
              key={v.public_id}
              onClick={() => pick(v)}
            >
              {v.product_name}
              <span>SKU {v.sku}</span>
            </button>
          ))
        )}
      </div>
      {data && (
        <Pages
          count={data.count}
          page={page}
          go={(n) => {
            show(null);
            set(n);
          }}
        />
      )}
    </section>
  );
}
