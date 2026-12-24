import type { Tab } from "@/features/inventory/model/stock";
import { empty, tabs } from "@/features/inventory/model/stock";
import type { InventoryProps } from "@/features/inventory/model/useInventory";
import { useInventory } from "@/features/inventory/model/useInventory";
import { StockAction } from "@/features/inventory/ui/StockAction";
import { StockFilters } from "@/features/inventory/ui/StockFilters";
import { StockTable } from "@/features/inventory/ui/StockTable";
import { money } from "@/shared/format/money";
import { Pages } from "@/shared/ui/Pages";
import { Metrics, Skeleton, TableSkeleton } from "@/shared/ui/Skeleton";
import { Plus, SlidersHorizontal } from "lucide-react";

export function Inventory(props: InventoryProps) {
  const { user } = props;
  const {
    params,
    can,
    financial,
    write,
    tab,
    filters,
    page,
    sites,
    summary,
    data,
    error,
    action,
    open,
    notice,
    notify,
    editing,
    edit,
    site,
    search,
    sku,
    kind,
    change,
    labels,
    sourceDate,
    active,
  } = useInventory(props);

  return (
    <>
      <header>
        <div>
          <h1>Остатки на текущий момент</h1>
          {sourceDate && (
            <button
              className="textAction"
              onClick={() =>
                change("moves", {
                  ...filters,
                  from: sourceDate,
                  to: sourceDate,
                  kind: "",
                })
              }
            >
              Движения за {sourceDate.split("-").reverse().join(".")} ↗
            </button>
          )}
          {!sku && new URLSearchParams(params).has("allArticles") && (
            <small>
              Показаны все SKU. На складе можно выбрать один артикул.
            </small>
          )}
        </div>
        {can("catalog_write") && (
          <button className="calendar" onClick={() => open({ kind: "site" })}>
            <Plus size={16} />
            Новый склад
          </button>
        )}
      </header>
      {!summary && !error && (
        <Skeleton shape="metrics">
          <Metrics
            labels={[
              "На складах",
              "В резерве",
              "Доступно",
              ...(financial ? ["Стоимость"] : []),
            ]}
          />
        </Skeleton>
      )}
      {summary && (
        <div className="metrics">
          {[
            ["На складах", summary.quantity],
            ["В резерве", summary.reserved],
            ["Доступно", summary.available],
            ...(financial && summary.value != null
              ? [["Стоимость", money(summary.value)]]
              : []),
          ].map(([label, v]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      )}
      <section className="panel">
        <div className="stockHead">
          <div className="filters channels">
            {(Object.keys(tabs) as Tab[]).map((k) => (
              <button
                key={k}
                aria-pressed={tab === k}
                onClick={() => change(k)}
              >
                {tabs[k]}
              </button>
            ))}
          </div>
          <button className="calendar" onClick={() => edit(true)}>
            <SlidersHorizontal size={17} />
            Фильтры
          </button>
        </div>
        {active.length > 0 && (
          <div className="filters registerFilters">
            {active.join(" · ")}
            <button onClick={() => change(tab, empty)}>Сбросить</button>
          </div>
        )}
        {tab === "moves" && (
          <p>
            <small>
              Период и тип операции ограничивают журнал. Верхние показатели
              отражают текущие остатки.
            </small>
          </p>
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        {error ? (
          <div role="alert">
            Не удалось загрузить данные склада
            <button onClick={() => change(tab, empty)}>
              Сбросить и повторить
            </button>
          </div>
        ) : !data ? (
          <TableSkeleton
            headers={["Товар · SKU", "Склад", ...labels]}
            warehouse
            rows={tab === "stock" ? 2 : 3}
          />
        ) : !data.count ? (
          <p className="notice">
            {tab === "holds"
              ? "Активных резервов нет"
              : "По этим условиям записей нет"}
          </p>
        ) : (
          <>
            <StockTable
              can={can}
              financial={financial}
              write={write}
              data={data}
              open={open}
              labels={labels}
            />
            <Pages
              page={page}
              count={data.count}
              go={(n) => change(tab, filters, n)}
            />
          </>
        )}
      </section>
      {editing && (
        <StockFilters
          user={user}
          tab={tab}
          filters={filters}
          sites={sites}
          edit={edit}
          site={site}
          search={search}
          sku={sku}
          kind={kind}
          change={change}
        />
      )}
      {action && (
        <StockAction
          action={action}
          sites={sites}
          demo={user.demo}
          close={() => open(null)}
          saved={(msg) => {
            open(null);
            change(action.kind === "reserve" ? "holds" : tab);
            notify(msg);
          }}
        />
      )}
    </>
  );
}
