import type { ChartMode } from "./useChart";
export function ChartPicker({ chart }: { chart: ChartMode }) {
  return (
    <select
      className="chartPicker"
      aria-label={chart.label}
      value={chart.mode}
      onChange={(e) => chart.change(e.target.value)}
    >
      {chart.modes.map((m) => (
        <option key={m}>{m}</option>
      ))}
    </select>
  );
}
