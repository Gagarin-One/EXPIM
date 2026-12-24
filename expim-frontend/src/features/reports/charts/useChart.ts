import { useState } from "react";

export function useChart(id: string, modes: string[]) {
  const [mode, set] = useState(() => {
    try {
      const saved = localStorage.getItem(id);
      if (saved && modes.includes(saved)) return saved;
    } catch {}
    return modes[0];
  });

  function change(value: string) {
    set(value);
    try {
      localStorage.setItem(id, value);
    } catch {
      /* The selection still applies in memory. */
    }
  }
  return {
    mode,
    modes,
    change,
    label: id.endsWith("trend") ? "Вид динамики" : "Вид формирования прибыли",
  };
}
export type ChartMode = ReturnType<typeof useChart>;
export function useBridgeChart(owner: string) {
  return useChart(owner + ".bridge", ["Круговая", "Каскад", "Столбцы"]);
}

export function useTrendChart(owner: string) {
  return useChart(owner + ".trend", ["Линии", "Столбцы", "Площадь", "Таблица"]);
}
