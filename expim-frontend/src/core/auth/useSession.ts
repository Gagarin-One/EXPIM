import { setCsrf } from "@/api/client";
import type { components } from "@/api/schema";
import { useEffect, useState } from "react";
import { loadSession, login, loginDemo, logout } from "./api";

export type Schema = components["schemas"];

export type Identity = Schema["Identity"];

export type AccessProps = { children: React.ReactNode };

export function useSession() {
  const [user, setUser] = useState<Identity | null>();
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  function apply(session: Awaited<ReturnType<typeof loadSession>>) {
    setDemo(session.demo);
    setCsrf(session.csrf);
    setUser(session.user);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось выполнить запрос.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    void loadSession()
      .then((result) => {
        if (active) apply(result);
      })
      .catch((e) => setError(e.message))
      .finally(() => {
        if (active) setBusy(false);
      });
    const update = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setUser(undefined);
      void run(async () => apply(await loadSession()));
    };
    const expired = () => {
      if (active)
        void loadSession()
          .then((result) => {
            if (active) apply(result);
          })
          .catch(() => {
            if (active) setError("Не удалось проверить сессию");
          });
    };
    window.addEventListener("expim:forbidden", expired);
    window.addEventListener("pageshow", update);
    return () => {
      active = false;
      window.removeEventListener("expim:forbidden", expired);
      window.removeEventListener("pageshow", update);
    };
  }, []);
  function accept(data: Identity | undefined, status: number) {
    if (!data)
      throw Error(
        status === 429
          ? "Слишком много попыток. Попробуйте через 15 минут."
          : "Не удалось войти. Проверьте данные или обновите страницу.",
      );
    setCsrf(data.csrf);
    setUser(data);
  }
  function signOut() {
    void run(async () => {
      const { response } = await logout();
      if (!response.ok && response.status !== 403)
        throw Error("Не удалось выйти.");
      setUser(null);
      apply(await loadSession());
    });
  }
  function signIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    void run(async () => {
      const { data, response } = await login(
        String(fields.get("username")),
        String(fields.get("password")),
      );
      accept(data, response.status);
    });
  }
  function signInDemo(role: Schema["DemoRole"]) {
    void run(async () => {
      const { data, response } = await loginDemo(role);
      accept(data, response.status);
    });
  }
  return { user, demo, busy, error, signInDemo, signOut, signIn };
}
