import { categories, date } from "@/features/finance/model/register";
import type { RegisterProps } from "@/features/finance/model/useRegister";
import { useRegister } from "@/features/finance/model/useRegister";
import { JournalPickers } from "@/features/finance/ui/JournalPickers";

type Props = Pick<RegisterProps, "tab"> &
  Pick<
    ReturnType<typeof useRegister>,
    "scopeMarket" | "collapsed" | "collapse" | "filter" | "refresh"
  >;
export function RegisterFilters({
  tab,
  scopeMarket,
  collapsed,
  collapse,
  filter,
  refresh,
}: Props) {
  return (
    <>
      {tab === "Проводки" ? (
        <>
          {filter.metric && (
            <button
              className="textAction"
              onClick={() => refresh({ ...filter, metric: "" })}
            >
              {{
                revenue: "Выручка",
                cogs: "Себестоимость",
                gross: "Валовая прибыль",
                expense: "Расходы",
                profit: "Прибыль",
              }[filter.metric] ?? filter.metric}{" "}
              ×
            </button>
          )}
          {scopeMarket && <p>{scopeMarket}</p>}
          <button
            className="journalToggle"
            aria-expanded={!collapsed}
            onClick={() => collapse(!collapsed)}
          >
            {collapsed
              ? [
                  filter.from ? date(filter.from) : "Начало",
                  filter.to ? date(filter.to) : "Сегодня",
                  filter.expense,
                  filter.account,
                  filter.sku.join(", "),
                ]
                  .filter(Boolean)
                  .join(" · ") + " · Изменить"
              : "Свернуть фильтры"}
          </button>
          <form
            className={"channels journalFilters" + (collapsed ? " folded" : "")}
            onSubmit={(e) => {
              e.preventDefault();
              collapse(true);
              const fields = new FormData(e.currentTarget);
              const value = (name: string) =>
                String(fields.get(name) ?? "").trim();
              refresh({
                ...filter,
                from: value("from"),
                to: value("to"),
                account: value("account"),
                expense: value("expense"),
                sku: fields.getAll("sku").map(String),
              });
            }}
          >
            <label>
              С
              <input
                type="date"
                name="from"
                defaultValue={filter.from}
                onChange={(e) => {
                  e.currentTarget.form!.querySelector<HTMLInputElement>(
                    "[name=to]",
                  )!.min = e.currentTarget.value;
                }}
              />
            </label>
            <label>
              По
              <input
                name="to"
                type="date"
                min={filter.from}
                defaultValue={filter.to}
              />
            </label>
            <JournalPickers
              account={filter.account}
              expense={filter.expense}
              sku={filter.sku}
            />
            <button className="primary">Применить</button>
          </form>
        </>
      ) : tab === "План счетов" ? (
        <div className="channels">
          <select
            aria-label="Категория"
            value={filter.category}
            onChange={(e) =>
              refresh({
                ...filter,
                category: e.target.value as typeof filter.category,
              })
            }
          >
            <option value="">Все категории</option>
            {Object.entries(categories).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="row">
          <p>Итоги с начала учёта по указанную дату включительно</p>
          <select
            aria-label="Порядок закрытий"
            value={filter.ordering}
            onChange={(e) => refresh({ ...filter, ordering: e.target.value })}
          >
            <option value="-through">Сначала новые</option>
            <option value="through">Сначала ранние</option>
          </select>
        </div>
      )}
    </>
  );
}
