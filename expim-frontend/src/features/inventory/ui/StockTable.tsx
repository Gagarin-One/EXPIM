import { ProductLink } from "@/entities/product/ProductLink";
import { kinds } from "@/features/inventory/model/actions";
import { stamp } from "@/features/inventory/model/format";
import type { Row } from "@/features/inventory/model/stock";
import { names } from "@/features/inventory/model/stock";
import { useInventory } from "@/features/inventory/model/useInventory";
import { money } from "@/shared/format/money";

type Props = Pick<
  ReturnType<typeof useInventory>,
  "can" | "financial" | "write" | "open" | "labels"
> & { data: NonNullable<ReturnType<typeof useInventory>["data"]> };
export function StockTable({
  can,
  financial,
  write,
  data,
  open,
  labels,
}: Props) {
  function cells(r: Row) {
    if ("available" in r)
      return [
        r.quantity,
        r.reserved,
        r.available,
        ...(financial ? [money(r.value)] : []),
        ...(write
          ? [
              <div className="stockButtons" key="stock">
                <button
                  disabled={!r.available}
                  onClick={() => open({ kind: "reserve", row: r })}
                >
                  В резерв
                </button>
                <button
                  disabled={r.quantity <= r.reserved}
                  onClick={() => open({ kind: "move", row: r })}
                >
                  Переместить
                </button>
              </div>,
            ]
          : []),
      ];
    if ("delta" in r)
      return [
        stamp(r.at),
        names[r.kind] || r.kind,
        signed(r.delta),
        signed(r.reserved ?? 0),
      ];
    if ("arrived" in r)
      return [
        stamp(r.received),
        stamp(r.arrived),
        r.quantity,
        r.remaining,
        ...(financial
          ? [
              r.unit_cost
                ? Number(r.unit_cost).toLocaleString("ru-RU", {
                    maximumFractionDigits: 6,
                  }) + " ₽"
                : "—",
            ]
          : []),
      ];
    return [
      stamp(r.at),
      r.quantity,
      r.remaining,
      ...(write
        ? [
            <div className="stockButtons" key="holds">
              <button onClick={() => open({ kind: "release", row: r })}>
                Снять
              </button>
              {can("sales") && (
                <button onClick={() => open({ kind: "sell", row: r })}>
                  Продать
                </button>
              )}
            </div>,
          ]
        : []),
    ];
  }
  const signed = (n: number) => (
    <span className={n < 0 ? "negative" : ""}>
      {n > 0 ? "+" + n : n || "—"}
    </span>
  );
  return (
    <>
      <div className="scroll">
        <table className="operations warehouseTable">
          <thead>
            <tr>
              {["Товар · SKU", "Склад", ...labels].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.results.map((r) => (
              <tr
                key={
                  "variant" in r && "available" in r
                    ? r.variant + r.warehouse
                    : r.public_id
                }
              >
                <td>
                  <ProductLink id={r.product_id} sku={r.sku}>
                    {r.product_name}
                  </ProductLink>
                  <small>SKU {r.sku}</small>
                </td>
                <td data-label="Склад">
                  {r.warehouse_code}
                  {"available" in r && (
                    <small>{kinds[r.kind as keyof typeof kinds]}</small>
                  )}
                </td>
                {cells(r).map((v, i) => (
                  <td data-label={labels[i]} key={i}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
