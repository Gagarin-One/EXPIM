import { OperationDetails } from "@/entities/document/OperationDetails";
import type { ChartDetailProps } from "@/features/reports/model/useChartDetail";
import { useChartDetail } from "@/features/reports/model/useChartDetail";
import { money } from "@/shared/format/money";
import { Modal } from "@/shared/ui/Modal";
import { Pages } from "@/shared/ui/Pages";
import { Skeleton } from "@/shared/ui/Skeleton";

export function ChartDetail(props: ChartDetailProps) {
  const { slice, caption, close, journal } = props;
  const { page, go, selected, focus, data, show, error, fail, retry } =
    useChartDetail(props);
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
