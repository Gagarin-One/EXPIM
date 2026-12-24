import { Picker } from "@/entities/product/Picker";
import { empty, names } from "@/features/inventory/model/stock";
import type { InventoryProps } from "@/features/inventory/model/useInventory";
import { useInventory } from "@/features/inventory/model/useInventory";
import { PeriodFields } from "@/shared/period/PeriodFields";
import { Modal } from "@/shared/ui/Modal";

type Props = Pick<InventoryProps, "user"> &
  Pick<
    ReturnType<typeof useInventory>,
    | "tab"
    | "filters"
    | "sites"
    | "edit"
    | "site"
    | "search"
    | "sku"
    | "kind"
    | "change"
  >;
export function StockFilters({
  user,
  tab,
  filters,
  sites,
  edit,
  site,
  search,
  sku,
  kind,
  change,
}: Props) {
  return (
    <>
      <Modal title="Фильтры склада" close={() => edit(false)}>
        <form
          className="entryFields"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const value = (n: string) => String(f.get(n) || "").trim();
            change(tab, {
              ...filters,
              site: value("site"),
              search: value("search"),
              sku: value("sku"),
              ...(tab === "moves"
                ? {
                    from: value("from"),
                    to: value("to"),
                    kind: value("kind"),
                  }
                : {}),
            });
          }}
        >
          <label>
            Поиск товара
            <input
              type="search"
              name="search"
              placeholder="Название или SKU"
              defaultValue={search}
            />
          </label>
          <Picker initial={sku ? [sku] : []} />
          <Picker
            label="Склад"
            all="Все склады"
            name="site"
            initial={site ? [site] : []}
            options={sites.map((w) => ({
              code: w.code,
              title: "",
              value: w.public_id,
            }))}
          />
          {tab === "moves" && (
            <>
              <label>
                Операция
                <select name="kind" defaultValue={kind}>
                  <option value="">Все операции</option>
                  {Object.entries(names).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <PeriodFields initial={filters} demo={user.demo} />
            </>
          )}
          <button className="primary">Применить</button>
          <button type="button" onClick={() => change(tab, empty)}>
            Сбросить все
          </button>
        </form>
      </Modal>
    </>
  );
}
