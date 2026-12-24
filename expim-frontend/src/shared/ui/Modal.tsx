import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
