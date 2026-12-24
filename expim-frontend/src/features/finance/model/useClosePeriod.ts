import { closePeriod } from "@/features/finance/api/periods";
import { useState } from "react";

export type CloseProps = { cancel: () => void; done: () => void };

export function useClosePeriod({ done }: CloseProps) {
  const [through, choose] = useState("");
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  const [key, renew] = useState(() => crypto.randomUUID());
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Moscow",
  }).format(new Date());
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    lock(true);
    warn("");
    try {
      const r = await closePeriod(through, key);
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
  }
  return { through, choose, busy, error, warn, renew, today, submit };
}
