import { SourceDocument } from "@/entities/document/SourceDocument";
import type { OperationDetailsProps } from "@/entities/document/useOperationDetails";
import { useOperationDetails } from "@/entities/document/useOperationDetails";
import { money } from "@/shared/format/money";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

export const kinds: Record<string, string> = {
  sale: "Продажа",
  expense: "Расход",
  return: "Возврат",
  receipt: "Поступление",
  transfer: "Перемещение",
};

export function OperationDetails(props: OperationDetailsProps) {
  const { focus, close } = props;
  const { rows, error, opened, open, source, receipt, id } =
    useOperationDetails(props);
  return (
    <Modal title="Детали операции" close={close}>
      {error ? (
        <p role="alert">Не удалось загрузить проводки</p>
      ) : !rows ? (
        <Skeleton shape="compact" />
      ) : !source ? (
        "Нет проводок"
      ) : (
        <>
          <h3>
            {kinds[source.source_kind] ?? source.source_kind} №{" "}
            {source.source_document.slice(-8)}
          </h3>
          <p>
            {source.market ?? "Склад"} · SKU {source.sku}
          </p>
          {id && (
            <button className="calendar" onClick={() => open(true)}>
              {receipt ? "Открыть поступление" : "Открыть продажу"} ↗
            </button>
          )}
          <h3>Все проводки по строке документа</h3>
          {rows.map((r) => (
            <div
              key={r.public_id}
              className="traceRow"
              data-focus={r.public_id === focus}
            >
              <small>
                {r.date.split("-").reverse().join(".")} · №{" "}
                {r.document.slice(-8)}
              </small>
              {r.postings.map((p) => (
                <div className="line" key={p.code + String(p.debit)}>
                  {p.debit ? "Дт" : "Кт"} {p.code} · {p.title}
                  <span>{money(p.amount)}</span>
                </div>
              ))}
            </div>
          ))}
          {opened && id && (
            <SourceDocument
              receipt={receipt}
              id={id}
              close={() => open(false)}
            />
          )}
        </>
      )}
    </Modal>
  );
}
