import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { components } from "../api/schema";
import { money } from "./analytics";
import { Modal } from "./document-form";
import { OperationDetails } from "./source-document";
import { Pages } from "./product-data";
import Skeleton from "./skeleton";

type Journal = components["schemas"]["PaginatedJournalViewList"];
export type Slice = {
  name: string;
  value: string;
  metric: "gross" | "profit" | "revenue" | "cogs" | "expense";
  expense?: string;
  day?: string;
  until?: string;
};
export type Scope = {
  start?: string;
  end?: string;
  sku: string[];
  line__document__cabinet__market?: string;
  line__variant__product__public_id?: string;
};
export function ChartDetail({
  slice,
  scope,
  caption,
  close,
  journal,
}: {
  slice: Slice;
  scope: Scope;
  caption: string;
  close: () => void;
  journal?: () => void;
}) {
  const [page, go] = useState(1);
  const [selected, focus] = useState<Journal["results"][number] | null>(null);
  const [data, show] = useState<Journal | null>(null);
  const [error, fail] = useState(false);
  const [version, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void api
      .GET("/api/v1/finance/", {
        signal,
        params: {
          query: {
            ...scope,
            start: slice.day ?? scope.start,
            end: slice.until ?? slice.day ?? scope.end,
            metric: slice.metric,
            expense: slice.expense,
            page,
          },
        },
      })
      .then(({ data }) => {
        if (!signal.aborted) {
          if (data) show(data);
          else fail(true);
        }
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [scope, slice, page, version]);
  return (
    <Modal title={slice.name} close={close}>
      <div className="sliceSummary">
        <small>{caption}</small>
        <b className={Number(slice.value) < 0 ? "negative" : ""}>
          {money(slice.value)}
        </b>
      </div>
      {journal && (
        <button className="textAction" onClick={journal}>
          Открыть журнал проводок ↗
        </button>
      )}
      {error ? (
        <p role="alert">
          Не удалось загрузить операции
          <button
            onClick={() => {
              fail(false);
              retry((v) => v + 1);
            }}
          >
            Повторить
          </button>
        </p>
      ) : !data ? (
        <Skeleton shape="compact" />
      ) : !data.count ? (
        <p>Нет операций за выбранный период</p>
      ) : (
        <>
          <h3>Проводки · {data.count}</h3>
          {data.results.map((row) => {
            const posting = row.postings.find((p) =>
              ["revenue", "expense", "cogs"].includes(p.category),
            );
            if (!posting) return null;
            const negative =
              slice.metric === "profit" || slice.metric === "gross"
                ? posting.debit
                : posting.debit === (slice.metric === "revenue");
            return (
              <button
                className="line sliceRow"
                key={row.public_id}
                onClick={() => focus(row)}
              >
                <div>
                  {posting.title}
                  <small>
                    {row.date.split("-").reverse().join(".")} ·{" "}
                    {row.market ?? "Склад"} · SKU {row.sku}
                  </small>
                </div>
                <span className={negative ? "negative" : ""}>
                  {negative ? "−" : ""}
                  {money(posting.amount)} ↗
                </span>
              </button>
            );
          })}
          <Pages
            count={data.count}
            page={page}
            go={(n) => {
              show(null);
              go(n);
            }}
          />
        </>
      )}
      {selected && (
        <OperationDetails
          line={selected.line}
          focus={selected.public_id}
          close={() => focus(null)}
        />
      )}
    </Modal>
  );
}
