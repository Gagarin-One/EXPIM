import { useEffect, useState, useRef, useId } from "react";
import { ChevronDown, Check } from "lucide-react";
import { api } from "../api/client";
type Option = { code: string; title: string; value?: string };
export function Picker({
  options: local,
  initial = [],
  value,
  onChange,
  multi = false,
  label = "SKU",
  all = "Все SKU",
  name = "sku",
  disabled = false,
  required = false,
}: {
  options?: Option[];
  initial?: string[];
  value?: string[];
  onChange?: (values: string[]) => void;
  multi?: boolean;
  label?: string;
  all?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
}) {
  const remote = !local;
  const [draft, update] = useState(initial);
  const selected = value ?? draft;
  function set(values: string[]) {
    update(values);
    onChange?.(values);
  }
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);

  const [open, toggle] = useState(false);
  const [query, search] = useState("");
  const [items, show] = useState<Option[]>([]);
  const [page, go] = useState(1);
  const [more, next] = useState(false);
  const [status, state] = useState<"loading" | "error" | "ready">("ready");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!open) return;
    function position() {
      const rect = trigger.current!.getBoundingClientRect();
      const width = Math.min(innerWidth - 24, Math.max(320, rect.width));
      const below = innerHeight - rect.bottom - 16;
      const above = rect.top - 16;
      const up = below < 280 && above > below;
      Object.assign(pop.current!.style, {
        width: width + "px",
        left: Math.max(12, Math.min(rect.left, innerWidth - width - 12)) + "px",
        maxHeight: Math.max(100, up ? above : below) + "px",
        top: up ? "auto" : rect.bottom + 6 + "px",
        bottom: up ? innerHeight - rect.top + 6 + "px" : "auto",
      });
    }
    position();
    pop.current!.querySelector("input")!.focus({ preventScroll: true });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);
  useEffect(() => {
    if (!open || !remote) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const timer = setTimeout(() => {
      void api
        .GET("/api/v1/variants/", {
          signal,
          params: { query: { search: query.trim(), page, page_size: 30 } },
        })
        .then(({ data }) => {
          if (signal.aborted) return;
          if (!data) throw Error();
          const options = data.results.map((v) => ({
            code: v.sku,
            title: [
              v.product_name,
              ...v.listings.map((l) => l.external_id),
            ].join(" · "),
          }));
          show((old) => (page === 1 ? options : [...old, ...options]));
          next(Boolean(data.next));
          state("ready");
        })
        .catch(() => {
          if (!signal.aborted) state("error");
        });
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [remote, open, query, page, attempt]);
  function reset(text: string) {
    search(text);
    go(1);
    show([]);
    next(false);
    if (remote) state("loading");
  }
  const options: Option[] =
    local?.filter((a) =>
      (a.code + " " + a.title)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    ) ?? items;
  const codes = new Set(options.map((o) => o.value ?? o.code));
  const rows: Option[] =
    multi && !query
      ? [
          ...selected
            .filter((c) => !codes.has(c))
            .map((code) => ({ code, title: "Выбрано" })),
          ...options,
        ]
      : options;
  const account = local?.find((a) => (a.value ?? a.code) === selected[0]);
  const summary = !selected.length
    ? all
    : account
      ? [account.code, account.title].filter(Boolean).join(" · ")
      : selected.length > 2
        ? "Выбрано: " + selected.length
        : selected.join(", ");
  function close() {
    pop.current?.hidePopover();
    trigger.current?.focus();
  }
  return (
    <div className="codePicker">
      <span>{name === "sku" && !multi ? "Точный SKU" : label}</span>
      {selected.map((code) => (
        <input type="hidden" key={code} name={name} value={code} />
      ))}
      <button
        ref={trigger}
        disabled={disabled}
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        type="button"
        popoverTarget={id}
        title={summary}
      >
        <span>{summary}</span>
        <ChevronDown size={16} />
      </button>
      <div
        id={id}
        popover="auto"
        ref={pop}
        className="codeMenu"
        onToggle={(e) => {
          const visible = e.currentTarget.matches(":popover-open");
          toggle(visible);
          if (visible) reset("");
        }}
      >
        <input
          type="search"
          aria-label={"Поиск · " + label}
          placeholder={
            name === "sku"
              ? "SKU, товар или ID карточки"
              : name === "account"
                ? "Код или название счёта"
                : "Поиск"
          }
          value={query}
          onChange={(e) => reset(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.parentElement
                ?.querySelector<HTMLButtonElement>("[data-option]")
                ?.focus();
            }
          }}
        />
        {name === "sku" && (
          <small>
            Выбор по ID карточки задаёт SKU. Площадка выбирается отдельно.
          </small>
        )}
        <div className="codeChoices">
          {!required && (
            <button
              type="button"
              onClick={() => {
                set([]);
                close();
              }}
            >
              {all}
              {!selected.length && <Check size={16} />}
            </button>
          )}
          {rows.map(({ code, title, value = code }) => {
            const checked = selected.includes(value);
            return (
              <button
                key={value}
                data-option=""
                type="button"
                aria-pressed={checked}
                disabled={multi && !checked && selected.length >= 100}
                onClick={() => {
                  if (!multi) {
                    set([value]);
                    close();
                  } else
                    set(
                      checked
                        ? selected.filter((s) => s !== value)
                        : [...selected, value],
                    );
                }}
              >
                <b>{code}</b>
                <span>{title}</span>
                {checked && <Check size={16} />}
              </button>
            );
          })}
          {status === "loading" ? (
            <small>Загрузка…</small>
          ) : status === "error" ? (
            <button type="button" onClick={() => retry(attempt + 1)}>
              Повторить загрузку
            </button>
          ) : more ? (
            <button
              type="button"
              onClick={() => {
                state("loading");
                go(page + 1);
              }}
            >
              Показать ещё
            </button>
          ) : (
            !rows.length && <small>Ничего не найдено</small>
          )}
        </div>
        {multi && (
          <button type="button" onClick={close}>
            Готово · {selected.length || "все"}
          </button>
        )}
      </div>
    </div>
  );
}
