import type { ReactNode } from "react";

export type Shape =
  | "session"
  | "route"
  | "report"
  | "catalog"
  | "metrics"
  | "table"
  | "compact"
  | "form"
  | "product";

export function Skeleton({
  shape,
  children,
}: {
  shape: Shape;
  children?: ReactNode;
}) {
  return (
    <div
      className={"skeleton skeleton-" + shape}
      role="status"
      aria-label="Загрузка"
      aria-busy="true"
    >
      {shape === "session" ? (
        <div className="bootMark" aria-hidden="true">
          EXPIM
        </div>
      ) : shape === "route" ? (
        <span className="bone" />
      ) : shape === "catalog" ? (
        [0, 1].map((i) => (
          <div className="catalogItem" key={i} aria-hidden="true">
            <span className="bone skName" />
            <div className="articleTags">
              <div>
                <span className="bone" />
                <span className="bone" />
                <span className="bone" />
              </div>
            </div>
            <span className="bone skArrow" />
          </div>
        ))
      ) : shape === "compact" ? (
        <Lines count={2} />
      ) : shape === "form" ? (
        <div className="entryFields" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <span className="bone skName" />
              <span className="bone skInput" />
            </div>
          ))}
        </div>
      ) : (
        children
      )}
    </div>
  );
}

export function Lines({
  count,
  icon = false,
}: {
  count: number;
  icon?: boolean;
}) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div className="line skLine" key={i} aria-hidden="true">
          {icon && <span className="bone skIcon" />}
          <span className="bone skName" />
          <span className="bone skAmount" />
        </div>
      ))}
    </>
  );
}

export function Metrics({ labels }: { labels: string[] }) {
  return (
    <div className="metrics skMetrics" aria-hidden="true">
      {labels.map((label) => (
        <div key={label}>
          <span>{label}</span>
          <div className="skNumber">
            <span className="bone" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  headers,
  warehouse = false,
  rows = 3,
}: {
  headers: string[];
  warehouse?: boolean;
  rows?: number;
}) {
  return (
    <Skeleton shape="table">
      <div className="scroll" aria-hidden="true">
        <table className={"operations" + (warehouse ? " warehouseTable" : "")}>
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, i) => (
              <tr key={i}>
                {headers.map((h, col) => (
                  <td key={h} data-label={col ? h : undefined}>
                    <span className="bone" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Skeleton>
  );
}
