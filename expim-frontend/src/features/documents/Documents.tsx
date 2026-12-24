import { Fifo } from "@/entities/document/SourceDocument";
import { empty } from "@/features/documents/model/filters";
import type { DocumentsProps } from "@/features/documents/model/useDocuments";
import { useDocuments } from "@/features/documents/model/useDocuments";
import { DocumentFilters } from "@/features/documents/ui/DocumentFilters";
import { DocumentForm } from "@/features/documents/ui/DocumentForm";
import { DocumentTable } from "@/features/documents/ui/DocumentTable";
import { Pages } from "@/shared/ui/Pages";
import { TableSkeleton } from "@/shared/ui/Skeleton";
import { CalendarDays, Plus } from "lucide-react";

export function Documents(props: DocumentsProps) {
  const { sale, user } = props;
  const {
    filters,
    page,
    dialog,
    open,
    line,
    inspect,
    sites,
    list,
    error,
    notice,
    fifo,
    apply,
    save,
    label,
    headers,
  } = useDocuments(props);
  return (
    <>
      <header>
        <h1>{sale ? "Продажи" : "Поступления"}</h1>
        <button
          className="primary createDoc"
          disabled={!sites}
          onClick={() => open("new")}
        >
          <Plus size={18} />
          {sale ? "Новая продажа" : "Новое поступление"}
        </button>
      </header>
      <section className="panel">
        <div className="filters registerFilters">
          <button onClick={() => open("filters")}>
            <CalendarDays size={16} />
            Фильтры · {label}
          </button>
          {filters.sku.length > 0 && <span>SKU {filters.sku.join(", ")}</span>}
          {filters.search && <span>{filters.search}</span>}
          {filters.market && <span>{filters.market}</span>}
          {filters.warehouse && (
            <span>
              {sites?.find((w) => w.public_id === filters.warehouse)?.code}
            </span>
          )}
          {Object.values(filters).some((v) => v.length > 0) && (
            <button onClick={() => apply(empty)}>Сбросить</button>
          )}
          <small>
            Документов ·{" "}
            {list ? (
              list.count
            ) : (
              <span className="skCount" aria-label="Загрузка" />
            )}
          </small>
        </div>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {error ? (
          <div role="alert">
            Не удалось загрузить данные
            <button onClick={() => apply(filters)}>Повторить</button>
          </div>
        ) : !list ? (
          <TableSkeleton headers={headers} />
        ) : !list.results.length ? (
          "Нет документов по выбранным условиям"
        ) : (
          <>
            <DocumentTable
              sale={sale}
              inspect={inspect}
              list={list}
              fifo={fifo}
              headers={headers}
            />
            <Pages
              page={page}
              count={list.count}
              go={(n) => apply(filters, n)}
            />
          </>
        )}
      </section>
      {dialog === "filters" && (
        <DocumentFilters
          sale={sale}
          user={user}
          filters={filters}
          open={open}
          sites={sites}
          apply={apply}
        />
      )}
      {dialog === "new" && sites && (
        <DocumentForm
          demo={user.demo}
          sale={sale}
          sites={sites}
          save={save}
          close={() => open(null)}
        />
      )}
      {line && <Fifo line={line} close={() => inspect(null)} />}
    </>
  );
}
