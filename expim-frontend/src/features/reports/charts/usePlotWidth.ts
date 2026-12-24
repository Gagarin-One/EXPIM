import { useEffect, useRef, useState } from "react";

export function usePlotWidth(mode: string, hasData: boolean) {
  const plot = useRef<HTMLDivElement>(null);
  const [available, measure] = useState(640);
  useEffect(() => {
    if (!plot.current) return;
    const observer = new ResizeObserver(([entry]) =>
      measure(Math.floor(entry.contentRect.width)),
    );
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, [mode, hasData]);
  return { plot, available };
}

export function plotWidth(available: number, count: number) {
  return Math.max(Math.min(available, 960), count * 42, 300);
}
