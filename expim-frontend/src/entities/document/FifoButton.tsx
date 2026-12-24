import { ChevronRight, Layers } from "lucide-react";

export function FifoButton({
  onClick,
  label = "FIFO",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      className="fifoButton"
      onClick={onClick}
      title="Показать расчёт себестоимости по партиям"
    >
      <Layers size={16} aria-hidden="true" />
      {label}
      <ChevronRight size={15} aria-hidden="true" />
    </button>
  );
}
