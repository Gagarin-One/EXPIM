import type { PickerProps } from "@/entities/product/usePicker";
import { usePicker } from "@/entities/product/usePicker";
import { Check, ChevronDown } from "lucide-react";

export function Picker(props: PickerProps) {
  const {
    multi = false,
    label = "SKU",
    all = "Все SKU",
    name = "sku",
    disabled = false,
    required = false,
  } = props;
  const {
    selected,
    set,
    id,
    trigger,
    pop,
    open,
    toggle,
    query,
    page,
    go,
    more,
    status,
    state,
    attempt,
    retry,
    reset,
    rows,
    summary,
    close,
  } = usePicker(props);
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
