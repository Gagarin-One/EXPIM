import { searchSku } from "@/entities/product/api";
import { useEffect, useId, useRef, useState } from "react";

export type Option = { code: string; title: string; value?: string };

export type PickerProps = {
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
};

export function usePicker({
  options: local,
  initial = [],
  value,
  onChange,
  multi = false,
  all = "Все SKU",
}: PickerProps) {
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
      void searchSku(query, page, signal)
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
  return {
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
  };
}
