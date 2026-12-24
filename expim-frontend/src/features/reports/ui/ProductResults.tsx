import { ProductLink } from "@/entities/product/ProductLink";
import { margin } from "@/features/reports/model/format";
import type { OverviewProps } from "@/features/reports/model/useOverview";
import { money } from "@/shared/format/money";
import { ChevronRight } from "lucide-react";
import type { Profit } from "../model/types";

type Props = Pick<OverviewProps, "product" | "finance"> & {
  threshold: number;
  report: Profit;
};
export function ProductResults({ product, finance, threshold, report }: Props) {
  return (
    <>
      <section className="panel products">
        <h2>
          {product
            ? "Результаты по площадкам"
            : finance
              ? "Финансы по артикулам"
              : "Эффективность товаров"}
        </h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  product ? "Площадка" : finance ? "SKU" : "Товар",
                  "Выручка",
                  "Себестоимость",
                  "Расходы",
                  "Прибыль",
                  "Маржа",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(product || finance
                ? Object.entries(product ? report.markets : report.sku).map(
                    ([name, v]) => ({ ...v, name, id: "" }),
                  )
                : report.product_rows
              )
                .sort((a, b) => Number(b.profit) - Number(a.profit))
                .map((v) => (
                  <tr key={v.id || v.name}>
                    <td>
                      {v.id ? (
                        <ProductLink id={v.id} className="productLink">
                          {" "}
                          {v.name}
                          <ChevronRight size={14} />
                        </ProductLink>
                      ) : v.name === "null" ? (
                        "Без площадки"
                      ) : (
                        v.name
                      )}
                    </td>
                    {[v.revenue, v.cogs, v.expenses, v.profit].map((n, i) => (
                      <td
                        data-label={
                          ["Выручка", "Себестоимость", "Расходы", "Прибыль"][i]
                        }
                        className={Number(n) < 0 ? "negative" : ""}
                        key={i}
                      >
                        {money(n)}
                      </td>
                    ))}
                    <td
                      data-label="Маржа"
                      className={
                        v.margin !== null && Number(v.margin) < threshold
                          ? "negative"
                          : ""
                      }
                    >
                      {margin(v.margin)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
