import type { Warehouse } from "@/entities/document/types";
import type { Action } from "@/features/inventory/model/actions";
import { labels } from "@/features/inventory/model/actions";
import { localTime } from "@/shared/format/localTime";
import { useRef, useState } from "react";
import { submitStock } from "../api/submitStock";

export type StockActionProps = {
  action: Action;
  sites: Warehouse[];
  demo: boolean;
  close: () => void;
  saved: (message: string) => void;
};

export function useStockAction({
  action,
  sites,
  demo,
  saved,
}: StockActionProps) {
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const key = useRef({ signature: "", id: "", pending: false });
  const row = action.kind === "site" ? null : action.row;
  const max = row
    ? "available" in row
      ? action.kind === "reserve"
        ? row.available
        : row.quantity - row.reserved
      : row.remaining
    : 0;
  const targets = sites.filter(
    (w) =>
      w.public_id !== row?.warehouse &&
      !(w.kind === "transit" && row && "kind" in row && row.kind === "transit"),
  );
  const [at] = useState(() => {
    let value = demo ? "2025-12-07T19:00" : localTime();
    if (
      row &&
      "at" in row &&
      Date.parse(row.at) > Date.parse(value + ":00+03:00")
    )
      value = new Date(Date.parse(row.at) + 10860000)
        .toISOString()
        .slice(0, 16);
    return value;
  });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (key.current.pending) return;
    const form = new FormData(e.currentTarget);
    const field = (name: string) => String(form.get(name) || "").trim();
    if (
      action.kind === "move" &&
      !targets.some((w) => w.public_id === field("destination"))
    )
      return fail("Выберите склад назначения.");
    const signature = JSON.stringify(Array.from(form.entries()));
    if (signature !== key.current.signature)
      key.current = { signature, id: crypto.randomUUID(), pending: false };

    const shared = {
      warehouse: row?.warehouse || "",
      quantity: Number(field("quantity")),
      at: field("at") + ":00+03:00",
    };
    key.current.pending = true;
    lock(true);
    fail("");
    try {
      const result = await submitStock(action, field, shared, key.current.id);
      if (!result) return;
      if (result.data) {
        saved(
          action.kind === "site"
            ? "Склад создан · " + field("code")
            : labels[action.kind] +
                " · " +
                row?.sku +
                " · " +
                shared.quantity +
                " шт.",
        );
        return;
      }
      const detail = (result.error as { error?: { detail?: string } })?.error
        ?.detail;
      fail(
        detail === "Closed period"
          ? "Период закрыт."
          : detail === "Insufficient stock"
            ? "Не хватает свободных единиц на выбранную дату."
            : action.kind === "site"
              ? "Проверьте код склада. Он должен быть уникальным."
              : "Операция не проведена. Проверьте дату и остаток или обновите страницу.",
      );
    } catch {
      fail("Ответ не получен. Повторите отправку без изменения данных.");
    } finally {
      key.current.pending = false;
      lock(false);
    }
  }
  return { busy, error, row, max, targets, at, submit };
}
