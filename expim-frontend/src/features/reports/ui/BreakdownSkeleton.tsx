import { six } from "@/features/reports/ui/placeholders";

export function Bridge({ mode }: { mode: string }) {
  if (mode === "Круговая")
    return (
      <div className="ringWrap">
        <div className="ringLayout">
          <div className="ring bone">
            <div>
              <span className="bone skName" />
              <span className="bone skAmount" />
            </div>
          </div>
          <div className="ringLegend">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="skSegment">
                <span className="bone" />
                <div>
                  <span className="bone skName" />
                  <span className="bone skAmount" />
                </div>
                <span className="bone" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  const rows = six.map((i) => (
    <div key={i}>
      <div className="row skLine">
        <span className="bone skName" />
        <span className="bone skAmount" />
      </div>
      <div className="track">
        <span
          className="bone"
          style={{ width: [95, 75, 60, 37, 48, 68][i] + "%" }}
        />
      </div>
    </div>
  ));
  if (mode === "Столбцы") return <div className="breakBars">{rows}</div>;
  return (
    <>
      <div className="compactChart">{rows}</div>
      <div className="scroll plot">
        <div className="chart skCascade">
          <div className="axis" />
          {six.map((i) => (
            <div className="step" key={i}>
              <span
                className="bone"
                style={{
                  bottom: [0, 54, 45, 36, 26, 0][i] + "%",
                  height: [84, 30, 9, 9, 10, 26][i] + "%",
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
