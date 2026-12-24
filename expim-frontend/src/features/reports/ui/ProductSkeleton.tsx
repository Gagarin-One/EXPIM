import { useBridgeChart } from "@/features/reports/charts/useChart";
import { ReportSkeleton } from "@/features/reports/ui/ReportSkeleton";
import { Skeleton } from "@/shared/ui/Skeleton";

export function ProductSkeleton({
  owner,
  finance,
  from,
  to,
}: {
  owner: string;
  finance: boolean;
  from: string;
  to: string;
}) {
  const chart = useBridgeChart(owner);
  return (
    <>
      <Skeleton shape="product">
        <header>
          <span className="bone" />
          {finance && <span className="bone" />}
        </header>
        {finance && (
          <div className="channels">
            <span className="bone" />
            <span className="bone" />
            <span className="bone" />
          </div>
        )}
      </Skeleton>
      {finance ? (
        <ReportSkeleton
          owner={owner}
          finance={false}
          product
          market=""
          chart={chart}
          stockLabel="Остатки на конец периода"
          from={from}
          to={to}
        />
      ) : (
        <div className="panel">
          <Skeleton shape="compact" />
        </div>
      )}
    </>
  );
}
