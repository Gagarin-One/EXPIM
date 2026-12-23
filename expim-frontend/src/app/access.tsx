"use client";
import { useEffect, useState } from "react";
import { api, setCsrf } from "../api/client";
import Skeleton from "./skeleton";
import Shell from "./shell";
import type { components } from "../api/schema";

type Schema = components["schemas"];
type Identity = Schema["Identity"];
const roles: Record<string, string> = {
  owner: "Собственник",
  finance: "Финансист",
  warehouse: "Кладовщик",
  manager: "Менеджер",
  admin: "Администратор",
};
const demoRoles: Schema["DemoRole"][] = ["owner", "finance", "warehouse"];

async function loadSession() {
  const { data: token } = await api.GET("/api/v1/auth/csrf/");
  if (!token) throw Error("Сервис входа недоступен.");
  const user = token.authenticated
    ? ((await api.GET("/api/v1/auth/me/")).data ?? null)
    : null;
  return { demo: token.demo, csrf: user?.csrf ?? token.csrf, user };
}
export default function Access({ children }: { children: React.ReactNode }) {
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
      const { response } = await api.POST("/api/v1/auth/logout/");
      if (!response.ok && response.status !== 403)
        throw Error("Не удалось выйти.");
      setUser(null);
      apply(await loadSession());
    });
  }
  if (user === undefined && busy) return <Skeleton shape="session" />;
  if (user)
    return (
      <Shell
        user={user}
        role={user.roles.map((r) => roles[r] ?? r).join(", ") || user.username}
        exit={signOut}
        error={error}
      >
        {children}
      </Shell>
    );
  return (
    <section className="login panel">
      <div className="brand">EXPIM</div>
      <h1>Вход в систему</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          void run(async () => {
            const { data, response } = await api.POST("/api/v1/auth/login/", {
              body: {
                username: String(fields.get("username")),
                password: String(fields.get("password")),
              },
            });
            accept(data, response.status);
          });
        }}
      >
        <label>
          Имя пользователя
          <input
            autoComplete="username"
            name="username"
            required
            maxLength={150}
          />
        </label>
        <label>
          Пароль
          <input
            autoComplete="current-password"
            name="password"
            type="password"
            required
            maxLength={512}
          />
        </label>
        <button className="primary" disabled={busy}>
          Войти
        </button>
      </form>
      {demo && (
        <div className="demo">
          <p>Демодоступ без пароля</p>
          {demoRoles.map((role) => (
            <button
              key={role}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const { data, response } = await api.POST(
                    "/api/v1/auth/demo/",
                    { body: { role } },
                  );
                  accept(data, response.status);
                })
              }
            >
              {roles[role]}
              <span aria-hidden>→</span>
            </button>
          ))}
        </div>
      )}

      {error && <p role="alert">{error}</p>}
    </section>
  );
}
