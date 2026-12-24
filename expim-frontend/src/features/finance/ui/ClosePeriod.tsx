import { date } from "@/features/finance/model/register";
import type { CloseProps } from "@/features/finance/model/useClosePeriod";
import { useClosePeriod } from "@/features/finance/model/useClosePeriod";
import { Modal } from "@/shared/ui/Modal";

export function Close(props: CloseProps) {
  const { cancel } = props;
  const { through, choose, busy, error, warn, renew, today, submit } =
    useClosePeriod(props);
  return (
    <Modal title="Закрытие периода" close={cancel} busy={busy}>
      <form className="entryFields" onSubmit={submit}>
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
