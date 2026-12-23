import { Picker } from "./picker";
import { useRef, useState } from "react";
import { api } from "../api/client";
import type { components } from "../api/schema";
import {
  DocumentForm,
  localTime,
  Modal,
  type Warehouse,
} from "./document-form";
type S = components["schemas"];
export type Action =
  | { kind: "site" }
  | { kind: "move" | "reserve"; row: S["Stock"] }
  | { kind: "release" | "sell"; row: S["HoldView"] };
const labels = {
  site: "Новый склад",
  move: "Перемещение",
  reserve: "Резервирование",
  release: "Снятие резерва",
  sell: "Продажа из резерва",
};
export const kinds = {
  own: "Собственный",
  marketplace: "Маркетплейс",
  transit: "В пути",
  quarantine: "Карантин",
};
export function StockAction({
  action,
  sites,
  demo,
  close,
  saved,
}: {
  action: Action;
  sites: Warehouse[];
  demo: boolean;
  close: () => void;
  saved: (message: string) => void;
}) {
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
  if (action.kind === "sell")
    return (
      <DocumentForm
        sale
        demo={demo}
        sites={sites}
        hold={action.row}
        close={close}
        save={() => saved("Продажа из резерва проведена")}
      />
    );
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
    const params = { header: { "Idempotency-Key": key.current.id } };
    const shared = {
      warehouse: row?.warehouse || "",
      quantity: Number(field("quantity")),
      at: field("at") + ":00+03:00",
    };
    key.current.pending = true;
    lock(true);
    fail("");
    try {
      let result;
      switch (action.kind) {
        case "site":
          result = await api.POST("/api/v1/warehouses/", {
            params,
            body: {
              code: field("code"),
              kind: field("kind") as keyof typeof kinds,
            },
          });
          break;
        case "move":
          result = await api.POST("/api/v1/inventory/transfers/", {
            params,
            body: {
              ...shared,
              variant: action.row.variant,
              destination: field("destination"),
            },
          });
          break;
        case "reserve":
          result = await api.POST("/api/v1/inventory/reservations/", {
            params,
            body: { ...shared, variant: action.row.variant },
          });
          break;
        case "release":
          result = await api.POST("/api/v1/inventory/releases/", {
            params,
            body: { ...shared, original: action.row.public_id },
          });
          break;
        default:
          return;
      }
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
  return (
    <Modal protect title={labels[action.kind]} busy={busy} close={close}>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="entryFields">
          {row ? (
            <>
              <p>
                {row.product_name} · {row.sku}
                <br />
                <small>
                  Склад {row.warehouse_code} · доступно для операции {max} шт.
                </small>
              </p>
              {action.kind === "move" && (
                <>
                  <Picker
                    name="destination"
                    label="Склад назначения"
                    required
                    all="Выберите склад"
                    options={targets.map((w) => ({
                      code: w.code,
                      title: "",
                      value: w.public_id,
                    }))}
                  />
                  {!targets.length && (
                    <small>Сначала добавьте ещё один склад.</small>
                  )}
                </>
              )}
              <label>
                Количество, шт.
                <input
                  name="quantity"
                  type="number"
                  min={1}
                  max={max}
                  required
                  defaultValue={1}
                />
              </label>
              <label>
                Дата и время · МСК
                <input
                  type="datetime-local"
                  name="at"
                  defaultValue={at}
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Код склада
                <input
                  name="code"
                  maxLength={80}
                  required
                  placeholder="Например, МСК-02"
                />
              </label>
              <label>
                Тип склада
                <select name="kind">
                  {Object.entries(kinds).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <button
            className="primary"
            disabled={busy || (action.kind === "move" && !targets.length)}
          >
            {row ? "Провести" : "Создать склад"}
          </button>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
}
