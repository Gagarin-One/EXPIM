import { Picker } from "@/entities/product/Picker";
import { empty } from "@/features/documents/model/filters";
import type { DocumentsProps } from "@/features/documents/model/useDocuments";
import { useDocuments } from "@/features/documents/model/useDocuments";
import { PeriodFields } from "@/shared/period/PeriodFields";
import { Modal } from "@/shared/ui/Modal";

type Props = Pick<DocumentsProps, "sale" | "user"> &
  Pick<ReturnType<typeof useDocuments>, "filters" | "open" | "sites" | "apply">;
export function DocumentFilters({
  sale,
  user,
  filters,
  open,
  sites,
  apply,
}: Props) {
  return (
    <>
      <Modal title="Фильтры" close={() => open(null)}>
        <form
          className="entryFields"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const val = (k: string) => String(f.get(k) || "").trim();
            apply({
              from: val("from"),
              to: val("to"),
              search: val("term"),
              sku: f.getAll("sku").map(String),
              warehouse: val("warehouse"),
              market: val("market"),
            });
          }}
        >
          <PeriodFields initial={filters} demo={user.demo} />
          <label>
            Поиск
            <input
              type="search"
              name="term"
              placeholder="Товар, SKU, ID карточки или поставщик"
              defaultValue={filters.search}
            />
          </label>
          <Picker multi initial={filters.sku} />
          <Picker
            label="Склад"
            all="Все склады"
            name="warehouse"
            initial={filters.warehouse ? [filters.warehouse] : []}
            options={(sites ?? []).map((w) => ({
              code: w.code,
              title: "",
              value: w.public_id,
            }))}
          />
          {sale && (
            <label>
              Площадка
              <select name="market" defaultValue={filters.market}>
                <option value="">Все площадки</option>
                <option>Ozon</option>
                <option>WB</option>
              </select>
            </label>
          )}
          <button className="primary">Применить</button>
          <button type="button" onClick={() => apply(empty)}>
            Сбросить все
          </button>
        </form>
      </Modal>
    </>
  );
}
