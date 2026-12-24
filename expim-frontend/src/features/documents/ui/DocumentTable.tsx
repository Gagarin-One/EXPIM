import { FifoButton } from "@/entities/document/FifoButton";
import { ProductLink } from "@/entities/product/ProductLink";
import type { DocumentsProps } from "@/features/documents/model/useDocuments";
import { useDocuments } from "@/features/documents/model/useDocuments";
import { price, stamp } from "@/shared/format/document";
import { money } from "@/shared/format/money";

type Props = Pick<DocumentsProps, "sale"> &
  Pick<ReturnType<typeof useDocuments>, "inspect" | "fifo" | "headers"> & {
    list: NonNullable<ReturnType<typeof useDocuments>["list"]>;
  };
export function DocumentTable({ sale, inspect, list, fifo, headers }: Props) {
  return (
    <>
      <div className="scroll">
        <table className="operations">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.results.flatMap((doc) =>
              doc.lines.map((l) => (
                <tr key={l.public_id}>
                  <td>{stamp(doc.effective_at)}</td>
                  <td data-label={headers[1]}>
                    <ProductLink id={l.product_id} sku={l.sku}>
                      {l.product_name} · {l.sku}
                    </ProductLink>
                  </td>
                  <td data-label={headers[2]}>
                    {sale
                      ? doc.market + " · " + l.external_id
                      : doc.supplier_name || "—"}
                  </td>
                  <td data-label="Склад">{l.warehouse_code}</td>
                  <td data-label="Кол-во">{l.quantity}</td>
                  <td data-label="Цена">
                    {l.unit_price ? price(l.unit_price) : "—"}
                  </td>
                  <td data-label="Сумма">
                    <b>{money(l.amount)}</b>
                  </td>
                  {fifo && (
                    <td data-label="Себестоимость">
                      <FifoButton onClick={() => inspect(l)} />
                    </td>
                  )}
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
