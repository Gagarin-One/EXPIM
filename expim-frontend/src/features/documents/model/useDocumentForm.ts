import type { Doc, S, Warehouse } from "@/entities/document/types";
import { charges, errors } from "@/features/documents/model/fields";
import { localTime } from "@/shared/format/localTime";
import { useEffect, useRef, useState } from "react";
import { documentOptions, saveDocument } from "../api/documents";

export type DocumentFormProps = {
  hold?: S["HoldView"];
  sale: boolean;
  sites: Warehouse[];
  close: () => void;
  save: (doc: Doc, day: string) => void;
  demo: boolean;
};

export function useDocumentForm({
  hold,
  sale,
  sites,
  save,
  demo,
}: DocumentFormProps) {
  const [variant, pick] = useState<Pick<
    S["Variants"],
    "sku" | "public_id" | "product_name"
  > | null>(hold ? { ...hold, public_id: hold.variant } : null);
  const [listing, choose] = useState("");
  const [options, fill] = useState<{
    listings: S["Listings"][];
    cabinets: S["Cabinets"][];
    suppliers: S["Suppliers"][];
  } | null>(null);
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const pending = useRef(false);
  const last = useRef({ key: "", signature: "" });
  const [at] = useState(() =>
    hold
      ? new Date(
          Math.max(
            Date.parse(hold.at) + 60000,
            Date.parse((demo ? "2025-12-07T19:00" : localTime()) + ":00+03:00"),
          ) + 10800000,
        )
          .toISOString()
          .slice(0, 16)
      : demo
        ? "2025-12-07T18:00"
        : localTime(),
  );
  useEffect(() => {
    if (!variant) return;
    const controller = new AbortController();
    const signal = controller.signal;
    async function load(id: string) {
      const options = await documentOptions(id, sale, signal);
      if (!signal.aborted) fill(options);
    }
    void load(variant.public_id).catch(() => {
      if (!signal.aborted)
        fail("Не удалось загрузить справочники. Выберите товар повторно.");
    });
    return () => controller.abort();
  }, [variant, sale]);
  const cabinet = (id: string) =>
    options?.cabinets.find((c) => c.public_id === id);
  const selected = options?.listings.find((l) => l.public_id === listing);
  const allowed = sites.filter(
    (w) =>
      (!hold || w.public_id === hold.warehouse) &&
      (w.kind === "own" || w.kind === "marketplace") &&
      (!sale ||
        (selected &&
          cabinet(selected.cabinet)?.warehouses.includes(w.public_id))),
  );
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!variant || pending.current) return;
    const fields = new FormData(e.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? "").trim();
    if (!allowed.some((w) => w.public_id === field("warehouse")))
      return fail("Выберите доступный склад.");
    const decimal = (name: string) => field(name).replace(",", ".");
    const shared = {
      at: field("at") + ":00+03:00",
      quantity: Number(field("quantity")),
      unit_price: decimal("price"),
      warehouse: field("warehouse"),
    };
    const expenses = Object.fromEntries(
      charges
        .map(([code]) => [code, decimal(code)])
        .filter(([, n]) => Number(n) > 0),
    );
    const saleBody = {
      ...shared,
      listing,
      expenses,
      original: hold?.public_id,
    };
    const receiptBody = {
      ...shared,
      variant: variant.public_id,
      supplier: field("supplier") || undefined,
    };
    const signature = JSON.stringify(sale ? saleBody : receiptBody);
    if (last.current.signature !== signature)
      last.current = { signature, key: crypto.randomUUID() };

    pending.current = true;
    lock(true);
    fail("");
    try {
      const result = await saveDocument(
        last.current.key,
        sale
          ? { sale: true, body: saleBody }
          : { sale: false, body: receiptBody },
      );
      if (result.data) {
        save(result.data, field("at").slice(0, 10));
        return;
      }
      const detail = (result.error as { error?: { detail?: unknown } })?.error
        ?.detail;
      fail(
        typeof detail === "string" && errors[detail]
          ? errors[detail]
          : result.response.status === 403
            ? "Нет прав или сеанс завершён."
            : "Документ не проведён. Проверьте дату, склад, количество и цены.",
      );
    } catch {
      fail(
        "Ответ сервера не получен. Повторите отправку без изменения данных, чтобы исключить дубликат.",
      );
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return {
    variant,
    pick,
    listing,
    choose,
    options,
    fill,
    busy,
    error,
    fail,
    at,
    cabinet,
    allowed,
    submit,
  };
}
