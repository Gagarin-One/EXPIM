import { useSearchParams } from "next/navigation";
import { remember } from "./routes";
import { JournalPickers } from "./journal-pickers";
import { TableSkeleton } from "./skeleton";
import { OperationDetails } from "./source-document";
import { useEffect, useState } from "react";
import type { components } from "../api/schema";
import { api } from "../api/client";
import Overview, { initial } from "./overview";
import { money } from "./analytics";
import { Pages } from "./product-data";
import { Modal } from "./document-form";

type Schema = components["schemas"];
type Result =
  | Schema["PaginatedJournalViewList"]
  | Schema["PaginatedAccountViewList"]
  | Schema["PaginatedClosedList"];
const titles = ["Отчёт", "Проводки", "План счетов", "Периоды"] as const;
const categories = {
  asset: "Активы",
  liability: "Обязательства",
  equity: "Капитал",
  revenue: "Выручка",
  cogs: "Себестоимость",
  expense: "Расходы",
};
const columns = {
  Проводки: ["Дата", "Документ", "Дебет", "Кредит", "Сумма"],
  "План счетов": ["Код", "Счёт", "Категория", "Группа", "Статус"],
  Периоды: ["Закрыто по", "Ответственный", "Выручка", "Расходы", "Прибыль"],
};
const date = (v: string) => v.split("-").reverse().join(".");
export default function Finance({
  owner,
  demo,
}: {
  owner: string;
  demo: boolean;
}) {
  const params = useSearchParams();
  const tab = titles.find((t) => t === params.get("view")) ?? "Отчёт";
  const link = {
    expense: params.get("expense") || "",
    account: params.get("account") || "",
  };
  function select(t: string, fields: Record<string, string> = {}) {
    const url = new URL(location.href);
    if (tab === "Отчёт") remember();
    if (t === "Отчёт") url.searchParams.delete("view");
    else url.searchParams.set("view", t);
    for (const [k, v] of Object.entries(fields)) {
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    }
    history.pushState(null, "", url);
    if (t !== "Отчёт") window.scrollTo(0, 0);
  }
  function journal(
    expense = "",
    metric = "",
    start = "",
    end = "",
    account = "",
  ) {
    select("Проводки", {
      expense,
      account,
      metric: expense ? "" : metric,
      jStart: start,
      jEnd: end,
      jPage: "",
      jSku: "",
      jCustom: "",
    });
  }
  return (
    <>
      <div className="channels financeTabs">
        {titles.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              if (t !== tab) {
                select(t);
              }
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Отчёт" ? (
        <Overview owner={owner} demo={demo} finance inspect={journal} />
      ) : (
        <Register
          key={tab}
          tab={tab}
          demo={demo}
          link={link}
          inspect={(code) => journal("", "", "", "", code)}
        />
      )}
    </>
  );
}
function Register({
  tab,
  demo,
  link,
  inspect,
}: {
  tab: keyof typeof columns;
  demo: boolean;
  link: { expense: string; account: string };
  inspect: (code: string) => void;
}) {
  const q = useSearchParams();
  const isJournal = tab === "Проводки";
  const prefix = isJournal ? "j" : tab === "План счетов" ? "a" : "p";
  const scopeMarket = q.get("scopeMarket") || "";
  const period = initial(demo, q.toString());
  const [collapsed, collapse] = useState(false);
  const [filter, apply] = useState(() => ({
    from: q.get("jStart") ?? period.from,
    to: q.get("jEnd") ?? period.to,
    metric: q.get("metric") || "",
    ...link,
    sku: q.getAll(q.has("jCustom") ? "jSku" : "sku"),
    category: (q.get("category") || "") as Schema["CategoryEnum"] | "",
    ordering: q.get("ordering") || "-through",
  }));
  const [page, go] = useState(() => Number(q.get(prefix + "Page")) || 1);
  const [entry, showEntry] = useState<Schema["JournalView"] | null>(null);
  const [closing, open] = useState(false);
  const [data, set] = useState<Result | null>(null);
  const [failed, fail] = useState(false);
  function refresh(next = filter, n = 1) {
    const u = new URL(location.href);
    const record = (k: string, v: string) => {
      if (v) u.searchParams.set(k, v);
      else u.searchParams.delete(k);
    };
    record(prefix + "Page", n > 1 ? String(n) : "");
    if (isJournal) {
      u.searchParams.set("jStart", next.from);
      u.searchParams.set("jEnd", next.to);
      for (const key of ["account", "expense", "metric"] as const)
        record(key, next[key]);
      record("jCustom", "1");
      u.searchParams.delete("jSku");
      next.sku.forEach((v) => u.searchParams.append("jSku", v));
    } else if (tab === "План счетов") record("category", next.category);
    else record("ordering", next.ordering);
    history.replaceState(null, "", u);
    go(n);
    apply({ ...next });
    set(null);
    fail(false);
  }
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      const { from, to, account, expense, sku, category, ordering } = filter;
      const response =
        tab === "Проводки"
          ? await api.GET("/api/v1/finance/", {
              signal,
              params: {
                query: {
                  page,
                  start: from || undefined,
                  end: to || undefined,
                  account: account || undefined,
                  metric: filter.metric || undefined,
                  line__document__cabinet__market: scopeMarket || undefined,
                  expense: expense || undefined,
                  sku,
                },
              },
            })
          : tab === "План счетов"
            ? await api.GET("/api/v1/finance/accounts/", {
                signal,
                params: { query: { page, category: category || undefined } },
              })
            : await api.GET("/api/v1/finance/periods/", {
                signal,
                params: { query: { page, ordering } },
              });
      if (!response.data) throw Error();
      if (!signal.aborted) set(response.data);
    }
    void load().catch(() => {
      if (!signal.aborted) fail(true);
    });
    return () => controller.abort();
  }, [tab, page, filter, scopeMarket]);
  const labels = columns[tab];
  return (
    <>
      <header>
        <h1>{tab}</h1>
        {tab === "Периоды" && (
          <button className="calendar" onClick={() => open(true)}>
            Закрыть период
          </button>
        )}
      </header>
      <section className="panel financePanel">
        {tab === "Проводки" ? (
          <>
            {filter.metric && (
              <button
                className="textAction"
                onClick={() => refresh({ ...filter, metric: "" })}
              >
                {{
                  revenue: "Выручка",
                  cogs: "Себестоимость",
                  gross: "Валовая прибыль",
                  expense: "Расходы",
                  profit: "Прибыль",
                }[filter.metric] ?? filter.metric}{" "}
                ×
              </button>
            )}
            {scopeMarket && <p>{scopeMarket}</p>}
            <button
              className="journalToggle"
              aria-expanded={!collapsed}
              onClick={() => collapse(!collapsed)}
            >
              {collapsed
                ? [
                    filter.from ? date(filter.from) : "Начало",
                    filter.to ? date(filter.to) : "Сегодня",
                    filter.expense,
                    filter.account,
                    filter.sku.join(", "),
                  ]
                    .filter(Boolean)
                    .join(" · ") + " · Изменить"
                : "Свернуть фильтры"}
            </button>
            <form
              className={
                "channels journalFilters" + (collapsed ? " folded" : "")
              }
              onSubmit={(e) => {
                e.preventDefault();
                collapse(true);
                const fields = new FormData(e.currentTarget);
                const value = (name: string) =>
                  String(fields.get(name) ?? "").trim();
                refresh({
                  ...filter,
                  from: value("from"),
                  to: value("to"),
                  account: value("account"),
                  expense: value("expense"),
                  sku: fields.getAll("sku").map(String),
                });
              }}
            >
              <label>
                С
                <input
                  type="date"
                  name="from"
                  defaultValue={filter.from}
                  onChange={(e) => {
                    e.currentTarget.form!.querySelector<HTMLInputElement>(
                      "[name=to]",
                    )!.min = e.currentTarget.value;
                  }}
                />
              </label>
              <label>
                По
                <input
                  name="to"
                  type="date"
                  min={filter.from}
                  defaultValue={filter.to}
                />
              </label>
              <JournalPickers
                account={filter.account}
                expense={filter.expense}
                sku={filter.sku}
              />
              <button className="primary">Применить</button>
            </form>
          </>
        ) : tab === "План счетов" ? (
          <div className="channels">
            <select
              aria-label="Категория"
              value={filter.category}
              onChange={(e) =>
                refresh({
                  ...filter,
                  category: e.target.value as typeof filter.category,
                })
              }
            >
              <option value="">Все категории</option>
              {Object.entries(categories).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="row">
            <p>Итоги с начала учёта по указанную дату включительно</p>
            <select
              aria-label="Порядок закрытий"
              value={filter.ordering}
              onChange={(e) => refresh({ ...filter, ordering: e.target.value })}
            >
              <option value="-through">Сначала новые</option>
              <option value="through">Сначала ранние</option>
            </select>
          </div>
        )}
        {failed ? (
          <p role="alert">
            Не удалось загрузить данные.{" "}
            <button onClick={() => refresh(filter, page)}>Повторить</button>
          </p>
        ) : !data ? (
          <TableSkeleton headers={labels} rows={tab === "Периоды" ? 1 : 6} />
        ) : !data.count ? (
          <p role="status">
            {tab === "Периоды"
              ? "Закрытых периодов пока нет"
              : "Нет записей по выбранным условиям"}
          </p>
        ) : (
          <>
            <div className="scroll">
              <table className="operations">
                <thead>
                  <tr>
                    {labels.map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((row) => {
                    function metric(key: string) {
                      if (!("snapshot" in row)) return "—";
                      const value = (
                        row.snapshot as Record<string, unknown> | null
                      )?.[key];
                      return typeof value === "string" ? (
                        <span className={Number(value) < 0 ? "negative" : ""}>
                          {money(value)}
                        </span>
                      ) : (
                        "—"
                      );
                    }
                    const cells =
                      "postings" in row
                        ? [
                            date(row.date),
                            <button
                              key={row.public_id}
                              className="ledgerLink"
                              onClick={() => showEntry(row)}
                            >
                              {row.market ?? "Склад"} · {row.sku} ↗
                              <small>№ {row.document.slice(-8)}</small>
                            </button>,
                            ...[true, false].map((side) =>
                              row.postings
                                .filter((p) => p.debit === side)
                                .map((p) => p.code + " · " + p.title)
                                .join(", "),
                            ),
                            money(row.postings[0].amount),
                          ]
                        : "code" in row
                          ? [
                              row.code,
                              row.group ? (
                                row.title
                              ) : (
                                <button
                                  className="ledgerLink"
                                  onClick={() => inspect(row.code)}
                                >
                                  {row.title} ↗
                                </button>
                              ),
                              categories[row.category],
                              row.parent_code ?? "—",
                              row.group
                                ? "Группа"
                                : row.active
                                  ? "Активен"
                                  : "Архив",
                            ]
                          : [
                              date(row.through),
                              row.actor,
                              metric("revenue"),
                              metric("expenses"),
                              metric("profit"),
                            ];
                    return (
                      <tr key={row.public_id}>
                        {cells.map((v, i) => (
                          <td key={labels[i]} data-label={labels[i]}>
                            {v}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pages
              page={page}
              count={data.count}
              go={(n) => refresh(filter, n)}
            />
          </>
        )}
      </section>
      {entry && (
        <OperationDetails
          line={entry.line}
          focus={entry.public_id}
          close={() => showEntry(null)}
        />
      )}
      {closing && (
        <Close
          cancel={() => open(false)}
          done={() => {
            open(false);
            refresh({ ...filter, ordering: "-through" });
          }}
        />
      )}
    </>
  );
}
function Close({ cancel, done }: { cancel: () => void; done: () => void }) {
  const [through, choose] = useState("");
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  const [key, renew] = useState(() => crypto.randomUUID());
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Moscow",
  }).format(new Date());
  return (
    <Modal title="Закрытие периода" close={cancel} busy={busy}>
      <form
        className="entryFields"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          lock(true);
          warn("");
          try {
            const r = await api.POST("/api/v1/finance/periods/", {
              params: { header: { "Idempotency-Key": key } },
              body: { through },
            });
            if (r.data) {
              done();
              return;
            }
            warn(
              r.response.status === 409
                ? "Этот период уже закрыт."
                : "Не удалось закрыть период. Проверьте дату и права доступа.",
            );
          } catch {
            warn("Нет ответа сервера. Повторите запрос с той же датой.");
          } finally {
            lock(false);
          }
        }}
      >
        <label>
          По дату включительно · МСК
          <input
            type="date"
            required
            max={today}
            disabled={busy}
            value={through}
            onChange={(e) => {
              choose(e.target.value);
              renew(crypto.randomUUID());
              warn("");
            }}
          />
        </label>
        <p>
          Закрытие фиксирует финансовые итоги всей компании по всем складам и
          площадкам. Отменить закрытие в интерфейсе нельзя.
        </p>
        {through && (
          <label key={through}>
            <input type="checkbox" required disabled={busy} /> Подтверждаю
            закрытие по {date(through)}
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !through}>
          Подтвердить закрытие
        </button>
      </form>
    </Modal>
  );
}
