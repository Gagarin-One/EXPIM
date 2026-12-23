import { Picker } from "./picker";
import Skeleton from "./skeleton";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { api } from "../api/client";
import type { components } from "../api/schema";
import { Pages } from "./product-data";

type S = components["schemas"];
export type Doc = S["DocumentView"];
export type Warehouse = S["Warehouses"];

export async function collect<T>(
  signal: AbortSignal,
  fetchPage: (
    page: number,
  ) => Promise<{ data?: { results: T[]; next?: string | null } }>,
) {
  const rows: T[] = [];
  for (let page = 1; !signal.aborted; page++) {
    const { data } = await fetchPage(page);
    if (!data) throw Error();
    rows.push(...data.results);
    if (!data.next) break;
  }
  return rows;
}

export function Modal({
  title,
  close,
  children,
  busy = false,
  protect = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  busy?: boolean;
  protect?: boolean;
}) {
  const [dirty, mark] = useState(false);
  const [confirm, ask] = useState(false);
  function dismiss() {
    if (busy) return;
    if (protect && dirty) ask(true);
    else close();
  }
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="panel documentDialog"
      ref={ref}
      onChangeCapture={(e) => {
        if (protect && e.target.getAttribute("type") !== "search") mark(true);
      }}
      onClickCapture={(e) => {
        if (
          protect &&
          (e.target as HTMLElement).closest("[data-option],.variantList button")
        )
          mark(true);
      }}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button disabled={busy} onClick={dismiss} aria-label="Закрыть">
          <X size={20} />
        </button>
      </div>
      {children}
      {confirm && (
        <Modal title="Отменить ввод?" close={() => ask(false)}>
          <p>Несохранённые данные будут потеряны.</p>
          <div className="channels">
            <button className="primary" onClick={() => ask(false)}>
              Продолжить заполнение
            </button>
            <button className="negative" onClick={close}>
              Отменить ввод
            </button>
          </div>
        </Modal>
      )}
    </dialog>
  );
}

function VariantPicker({ pick }: { pick: (v: S["Variants"]) => void }) {
  const [search, find] = useState("");
  const [page, set] = useState(1);
  const [data, show] = useState<{
    results: S["Variants"][];
    count: number;
  } | null>(null);
  const [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void api
        .GET("/api/v1/variants/", {
          params: { query: { search, page } },
          signal: controller.signal,
        })
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            show(data ?? null);
            fail(!data);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) fail(true);
        });
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, page]);
  return (
    <section>
      <label>
        Поиск товара
        <input
          type="search"
          value={search}
          placeholder="SKU, название или ID карточки"
          onChange={(e) => {
            show(null);
            set(1);
            find(e.target.value);
          }}
        />
      </label>
      <div className="variantList">
        {error ? (
          "Не удалось загрузить товары"
        ) : !data ? (
          <Skeleton shape="compact" />
        ) : !data.count ? (
          "Товары не найдены"
        ) : (
          data.results.map((v) => (
            <button
              type="button"
              className="line"
              key={v.public_id}
              onClick={() => pick(v)}
            >
              {v.product_name}
              <span>SKU {v.sku}</span>
            </button>
          ))
        )}
      </div>
      {data && (
        <Pages
          count={data.count}
          page={page}
          go={(n) => {
            show(null);
            set(n);
          }}
        />
      )}
    </section>
  );
}
const errors: Record<string, string> = {
  "Reservation exhausted": "Резерв исчерпан. Обновите список.",
  "Insufficient stock":
    "Недостаточно товара на складе. Проверьте количество, резервы и дату продажи.",
  "Closed period": "Этот период закрыт для изменений.",
  "Stock unavailable": "Склад недоступен для этой операции.",
  "Unknown listing or warehouse": "Карточка не связана с выбранным складом.",
  "Invalid expense account": "Статья расходов недоступна.",
};
const charges = [
  ["5200", "Комиссия"],
  ["5300", "Логистика"],
  ["5400", "Реклама"],
];
export function localTime() {
  const now = new Date(Date.now() + 3 * 3600000);
  return now.toISOString().slice(0, 16);
}
export function DocumentForm({
  hold,
  sale,
  sites,
  close,
  save,
  demo,
}: {
  hold?: S["HoldView"];
  sale: boolean;
  sites: Warehouse[];
  close: () => void;
  save: (doc: Doc, day: string) => void;
  demo: boolean;
}) {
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
      const [listings, cabinets, suppliers] = await Promise.all([
        sale
          ? collect<S["Listings"]>(signal, (page) =>
              api.GET("/api/v1/listings/", {
                params: {
                  query: { variant__public_id: id, page, page_size: 100 },
                },
                signal,
              }),
            )
          : [],
        sale
          ? collect<S["Cabinets"]>(signal, (page) =>
              api.GET("/api/v1/cabinets/", {
                params: { query: { page, page_size: 100 } },
                signal,
              }),
            )
          : [],
        sale
          ? []
          : collect<S["Suppliers"]>(signal, (page) =>
              api.GET("/api/v1/suppliers/", {
                params: { query: { page, page_size: 100 } },
                signal,
              }),
            ),
      ]);
      if (!signal.aborted) fill({ listings, cabinets, suppliers });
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
    const params = { header: { "Idempotency-Key": last.current.key } };
    pending.current = true;
    lock(true);
    fail("");
    try {
      const result = sale
        ? await api.POST("/api/v1/sales/", { params, body: saleBody })
        : await api.POST("/api/v1/receipts/", { params, body: receiptBody });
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
  return (
    <Modal
      protect
      title={sale ? "Новая продажа" : "Новое поступление"}
      close={close}
      busy={busy}
    >
      {!variant ? (
        <VariantPicker pick={pick} />
      ) : (
        <>
          <div className="row">
            <b>
              {variant.product_name} · {variant.sku}
            </b>
            {hold ? (
              <small>В резерве {hold.remaining} шт.</small>
            ) : (
              <button
                disabled={busy}
                onClick={() => {
                  pick(null);
                  choose("");
                  fill(null);
                  fail("");
                }}
              >
                Изменить
              </button>
            )}
          </div>
          {options && (
            <form onSubmit={submit}>
              <fieldset disabled={busy} className="entryFields">
                <label>
                  Дата и время · МСК
                  <input
                    type="datetime-local"
                    required
                    name="at"
                    defaultValue={at}
                  />
                </label>
                {sale ? (
                  <Picker
                    required
                    name="listing"
                    label="Карточка маркетплейса"
                    all={
                      options.listings.length
                        ? "Выберите карточку"
                        : "Нет карточек"
                    }
                    value={listing ? [listing] : []}
                    onChange={(v) => choose(v[0])}
                    options={options.listings.map((l) => ({
                      code: l.external_id,
                      title: [
                        cabinet(l.cabinet)?.market,
                        cabinet(l.cabinet)?.code,
                      ].join(" · "),
                      value: l.public_id,
                    }))}
                  />
                ) : (
                  <Picker
                    label="Поставщик"
                    all="Не указан"
                    name="supplier"
                    options={options.suppliers.map((s) => ({
                      code: s.name,
                      title: "",
                      value: s.public_id,
                    }))}
                  />
                )}
                <Picker
                  key={listing}
                  name="warehouse"
                  label="Склад"
                  required
                  disabled={sale && !listing}
                  initial={allowed.length === 1 ? [allowed[0].public_id] : []}
                  all={
                    sale && !listing
                      ? "Сначала выберите карточку"
                      : allowed.length
                        ? "Выберите склад"
                        : "Нет доступных складов"
                  }
                  options={allowed.map((w) => ({
                    code: w.code,
                    title: "",
                    value: w.public_id,
                  }))}
                />
                <div className="dates">
                  <label>
                    Количество, шт.
                    <input
                      name="quantity"
                      type="number"
                      step="1"
                      required
                      min="1"
                      max={hold?.remaining ?? 1000000000}
                      defaultValue="1"
                    />
                  </label>
                  <label>
                    Цена за единицу, ₽
                    <input
                      name="price"
                      required
                      inputMode="decimal"
                      placeholder="0,00"
                      pattern={
                        sale
                          ? "[0-9]{1,17}([.,][0-9]{1,2})?"
                          : "[0-9]{1,13}([.,][0-9]{1,6})?"
                      }
                    />
                  </label>
                </div>
                {sale && (
                  <fieldset>
                    <legend>Расходы на всю продажу, ₽</legend>
                    <div className="charges">
                      {charges.map(([code, label]) => (
                        <label key={code}>
                          {label}
                          <input
                            name={code}
                            placeholder="0,00"
                            inputMode="decimal"
                            pattern="[0-9]{1,17}([.,][0-9]{1,2})?"
                          />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                <button className="primary" disabled={!allowed.length || busy}>
                  {busy
                    ? "Сохранение…"
                    : sale
                      ? "Провести продажу"
                      : "Провести поступление"}
                </button>
              </fieldset>
            </form>
          )}
          {!options && !error && <Skeleton shape="form" />}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </Modal>
  );
}
