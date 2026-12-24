import { FifoButton } from "@/entities/document/FifoButton";
import type { FifoProps } from "@/entities/document/useFifo";
import { useFifo } from "@/entities/document/useFifo";
import type { SourceDocumentProps } from "@/entities/document/useSourceDocument";
import { useSourceDocument } from "@/entities/document/useSourceDocument";
import { price, stamp } from "@/shared/format/document";
import { money } from "@/shared/format/money";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

export function Fifo(props: FifoProps) {
  const { line, close } = props;
  const { receipt, open, data, error } = useFifo(props);
  return (
    <Modal title="Себестоимость FIFO" close={close}>
      <div className="fifoIntro">
        <strong>
          {line.product_name} · {line.quantity} шт.
        </strong>
        <small>Сначала списываются товары из самых ранних поступлений.</small>
      </div>
      {error ? (
        "Не удалось получить партии"
      ) : !data ? (
        <Skeleton shape="compact" />
      ) : !data.length ? (
        "Нет действующих списаний"
      ) : (
        data.map((r) => (
          <div className="productLine" key={r.public_id}>
            <div>
              <button className="ledgerLink" onClick={() => open(r.receipt)}>
                Поступление · {stamp(r.received_at)} ↗
              </button>
              <small>
                {r.quantity} шт. × {price(r.unit_cost)}
              </small>
            </div>
            <b>{money(r.posted)}</b>
          </div>
        ))
      )}
      {data?.length ? (
        <div className="line fifoTotal">
          Итого по FIFO <b>{money(data[0].line_cost)}</b>
        </div>
      ) : null}
      {receipt && (
        <SourceDocument receipt id={receipt} close={() => open("")} />
      )}
    </Modal>
  );
}

export function SourceDocument(props: SourceDocumentProps) {
  const { id, receipt = false, close } = props;
  const { doc, error, line, inspect } = useSourceDocument(props);
  return (
    <Modal
      title={(receipt ? "Поступление" : "Продажа") + " № " + id.slice(-8)}
      close={close}
    >
      {error ? (
        <p role="alert">Документ недоступен</p>
      ) : !doc ? (
        <Skeleton shape="compact" />
      ) : (
        <>
          <p>
            {stamp(doc.effective_at)} МСК ·{" "}
            {doc.market ?? doc.supplier_name ?? "Без поставщика"}
          </p>
          {doc.lines.map((r) => (
            <section key={r.public_id}>
              <h3>
                {r.product_name} · {r.sku}
              </h3>
              <div className="line">
                Склад<span>{r.warehouse_code}</span>
              </div>
              <div className="line">
                {r.quantity} шт. × {r.unit_price ? price(r.unit_price) : "—"}
                <b>{money(r.amount)}</b>
              </div>
              {!receipt && (
                <FifoButton label="Партии FIFO" onClick={() => inspect(r)} />
              )}
            </section>
          ))}
        </>
      )}
      {line && <Fifo line={line} close={() => inspect(null)} />}
    </Modal>
  );
}
