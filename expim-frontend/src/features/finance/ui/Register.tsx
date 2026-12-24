import { OperationDetails } from "@/entities/document/OperationDetails";
import type { RegisterProps } from "@/features/finance/model/useRegister";
import { useRegister } from "@/features/finance/model/useRegister";
import { Close } from "@/features/finance/ui/ClosePeriod";
import { RegisterFilters } from "@/features/finance/ui/RegisterFilters";
import { RegisterTable } from "@/features/finance/ui/RegisterTable";
import { Pages } from "@/shared/ui/Pages";
import { TableSkeleton } from "@/shared/ui/Skeleton";

export function Register(props: RegisterProps) {
  const { tab, inspect } = props;
  const {
    scopeMarket,
    collapsed,
    collapse,
    filter,
    page,
    entry,
    showEntry,
    closing,
    open,
    data,
    failed,
    refresh,
    labels,
  } = useRegister(props);
  return (
    <>
      <header>
        <h1>{tab}</h1>
        {tab === "Периоды" && (
          <button className="calendar" onClick={() => open(true)}>
            Закрыть период
          </button>
        )}
      </header>
      <section className="panel financePanel">
        <RegisterFilters
          tab={tab}
          scopeMarket={scopeMarket}
          collapsed={collapsed}
          collapse={collapse}
          filter={filter}
          refresh={refresh}
        />
        {failed ? (
          <p role="alert">
            Не удалось загрузить данные.{" "}
            <button onClick={() => refresh(filter, page)}>Повторить</button>
          </p>
        ) : !data ? (
          <TableSkeleton headers={labels} rows={tab === "Периоды" ? 1 : 6} />
        ) : !data.count ? (
          <p role="status">
            {tab === "Периоды"
              ? "Закрытых периодов пока нет"
              : "Нет записей по выбранным условиям"}
          </p>
        ) : (
          <>
            <RegisterTable
              inspect={inspect}
              showEntry={showEntry}
              data={data}
              labels={labels}
            />
            <Pages
              page={page}
              count={data.count}
              go={(n) => refresh(filter, n)}
            />
          </>
        )}
      </section>
      {entry && (
        <OperationDetails
          line={entry.line}
          focus={entry.public_id}
          close={() => showEntry(null)}
        />
      )}
      {closing && (
        <Close
          cancel={() => open(false)}
          done={() => {
            open(false);
            refresh({ ...filter, ordering: "-through" });
          }}
        />
      )}
    </>
  );
}
