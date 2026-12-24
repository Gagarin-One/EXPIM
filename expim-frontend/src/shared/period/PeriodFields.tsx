import type { Range } from "@/shared/period/types";
import { useState } from "react";

export function presets(demo: boolean): [string, Range][] {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Moscow",
  }).format(new Date());
  const now = new Date(today + "T00:00:00Z");
  const day = (offset: number) =>
    new Date(now.getTime() + offset * 86400000).toISOString().slice(0, 10);
  const monthStart = 1 - now.getUTCDate();
  const items: [string, Range][] = [
    ["Сегодня", { from: today, to: today }],
    ["Вчера", { from: day(-1), to: day(-1) }],
    ["7 дней", { from: day(-6), to: today }],
    ["30 дней", { from: day(-29), to: today }],
    ["Этот месяц", { from: day(monthStart), to: today }],
    [
      "Прошлый месяц",
      {
        from: day(monthStart - 1).slice(0, 7) + "-01",
        to: day(monthStart - 1),
      },
    ],
    ["Этот год", { from: today.slice(0, 4) + "-01-01", to: today }],
    ["Весь период", { from: "", to: "" }],
  ];
  if (demo)
    items.unshift([
      "Демо · 1–7 дек.",
      { from: "2025-12-01", to: "2025-12-07" },
    ]);
  return items;
}

export function PeriodFields({
  initial,
  demo,
}: {
  initial: Range;
  demo: boolean;
}) {
  const [range, set] = useState(initial);
  return (
    <fieldset>
      <legend>Период · МСК</legend>
      <div className="presets">
        {presets(demo).map(([label, r]) => (
          <button
            type="button"
            key={label}
            aria-pressed={range.from === r.from && range.to === r.to}
            onClick={() => set(r)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="dates">
        <label>
          С
          <input
            type="date"
            name="from"
            value={range.from}
            onChange={(e) => set({ ...range, from: e.target.value })}
          />
        </label>
        <label>
          По
          <input
            type="date"
            name="to"
            value={range.to}
            min={range.from}
            onChange={(e) => set({ ...range, to: e.target.value })}
          />
        </label>
      </div>
    </fieldset>
  );
}
