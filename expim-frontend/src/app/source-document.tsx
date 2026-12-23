import { ChevronRight, Layers } from "lucide-react";
import Skeleton from "./skeleton";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { components } from "../api/schema";
import { money } from "./analytics";
import { Modal, collect, type Doc } from "./document-form";
type S = components["schemas"];
import { stamp, price } from "./document-format";
export function FifoButton({
  onClick,
  label = "FIFO",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      className="fifoButton"
      onClick={onClick}
      title="Показать расчёт себестоимости по партиям"
    >
      <Layers size={16} aria-hidden="true" />
      {label}
      <ChevronRight size={15} aria-hidden="true" />
    </button>
  );
}

export function Fifo({
  line,
  close,
}: {
  line: S["LineView"];
  close: () => void;
}) {
  const [receipt, open] = useState("");
  const [data, show] = useState<S["Cost"][] | null>(null);
  const [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void collect<S["Cost"]>(signal, (page) =>
      api.GET("/api/v1/finance/fifo/", {
        params: {
          query: {
            issue__line__public_id: line.public_id,
            page,
            page_size: 100,
          },
        },
        signal,
      }),
    )
      .then((rows) => {
        if (!signal.aborted) show(rows);
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [line.public_id]);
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
function SourceDocument({
  id,
  receipt = false,
  close,
}: {
  id: string;
  receipt?: boolean;
  close: () => void;
}) {
  const [doc, show] = useState<Doc | null>(null);
  const [error, fail] = useState(false);
  const [line, inspect] = useState<S["LineView"] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void api
      .GET(
        receipt
          ? "/api/v1/receipts/{public_id}/"
          : "/api/v1/sales/{public_id}/",
        { params: { path: { public_id: id } }, signal },
      )
      .then(({ data }) => {
        if (signal.aborted) return;
        if (data) show(data);
        else fail(true);
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [id, receipt]);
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
const kinds: Record<string, string> = {
  sale: "Продажа",
  expense: "Расход",
  return: "Возврат",
  receipt: "Поступление",
  transfer: "Перемещение",
};
export function OperationDetails({
  line,
  focus,
  close,
}: {
  line: string;
  focus?: string;
  close: () => void;
}) {
  const [rows, show] = useState<S["JournalView"][] | null>(null);
  const [error, fail] = useState(false);
  const [opened, open] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void collect<S["JournalView"]>(signal, (page) =>
      api.GET("/api/v1/finance/", {
        signal,
        params: { query: { line__public_id: line, page, page_size: 100 } },
      }),
    )
      .then((r) => {
        if (!signal.aborted) show(r);
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [line]);
  const source = rows?.find((r) => r.public_id === focus) ?? rows?.[0];
  const receipt = source?.source_kind === "receipt";
  const id = receipt ? source.source_document : source?.sale;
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
