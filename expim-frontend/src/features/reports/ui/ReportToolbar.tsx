import { Picker } from "@/entities/product/Picker";
import type { OverviewProps } from "@/features/reports/model/useOverview";
import { useOverview } from "@/features/reports/model/useOverview";
import { PeriodFields } from "@/shared/period/PeriodFields";
import { CalendarDays, X } from "lucide-react";
import Link from "next/link";

type Props = Pick<OverviewProps, "product" | "demo" | "finance"> & {
  filters: ReturnType<typeof useOverview>["toolbar"];
};
export function ReportToolbar({ product, demo, finance, filters }: Props) {
  const {
    threshold,
    limit,
    range,
    clearMarket,
    market,
    skus,
    navigate,
    marketURL,
    period,
  } = filters;
  const { version, draft, edit, dialog, openFilters } = filters.dialogState;
  function apply(next: typeof range, selected = draft) {
    filters.apply(next, selected);
    dialog.current?.close();
  }
  return (
    <>
      <header>
        <h1>
          {product
            ? product.name
            : finance
              ? "Финансы"
              : market || "Обзор бизнеса"}
        </h1>
        <button className="calendar" onClick={openFilters}>
          <CalendarDays size={19} />
          {period} · Фильтры
        </button>
      </header>
      {finance && (
        <div className="filters">
          {market ? (
            <button onClick={clearMarket}>{market} ×</button>
          ) : (
            <small>Все площадки</small>
          )}
        </div>
      )}
      <dialog ref={dialog} aria-label="Фильтры" className="panel">
        <div className="row">
          <h2>Фильтры</h2>
          <button aria-label="Закрыть" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <form
          key={version}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            limit(Number(f.get("minMargin")));
            apply({ from: String(f.get("from")), to: String(f.get("to")) });
          }}
        >
          <PeriodFields initial={range} demo={demo} />
          <label>
            Красная зона для маржи ниже, %
            <input
              name="minMargin"
              type="number"
              step="0.01"
              min="0"
              max="100"
              defaultValue={threshold}
            />
          </label>
          <Picker
            multi
            value={draft}
            onChange={edit}
            options={product?.articles.map((a) => ({
              code: a.sku,
              title: [
                product.name,
                ...a.listings.map((l) => l.external_id),
              ].join(" · "),
            }))}
          />
          <button className="primary">Применить</button>
          <button
            type="button"
            onClick={() => {
              limit(0);
              apply({ from: "", to: "" }, []);
            }}
          >
            Сбросить все
          </button>
        </form>
      </dialog>
      <div className="filters">
        {product ? (
          <div className="channels marketSwitch">
            {["", "Ozon", "WB"].map((m) => (
              <button
                key={m}
                aria-pressed={market === m}
                onClick={() => navigate(m)}
              >
                {m || "Все площадки"}
              </button>
            ))}
          </div>
        ) : (
          !finance &&
          market && (
            <>
              <Link href={marketURL("")}>← Все площадки</Link>
              <Link href={marketURL(market === "WB" ? "Ozon" : "WB")}>
                {market === "WB" ? "Ozon" : "WB"} →
              </Link>
            </>
          )
        )}
        {threshold > 0 && (
          <button onClick={() => limit(0)}>
            Маржа ниже {threshold}% <X size={14} />
          </button>
        )}
        {skus.map((s) => (
          <button
            key={s}
            onClick={() =>
              apply(
                range,
                skus.filter((v) => v !== s),
              )
            }
          >
            {s} <X size={14} />
          </button>
        ))}
      </div>
    </>
  );
}
