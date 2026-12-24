"use client";
import type { AccessProps, Schema } from "@/core/auth/useSession";
import { useSession } from "@/core/auth/useSession";
import { Shell } from "@/core/shell/Shell";
import { Skeleton } from "@/shared/ui/Skeleton";

export const roles: Record<string, string> = {
  owner: "Собственник",
  finance: "Финансист",
  warehouse: "Кладовщик",
  manager: "Менеджер",
  admin: "Администратор",
};

export const demoRoles: Schema["DemoRole"][] = [
  "owner",
  "finance",
  "warehouse",
];

export function Access(props: AccessProps) {
  const { children } = props;
  const { user, demo, busy, error, signInDemo, signOut, signIn } = useSession();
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
      <form onSubmit={signIn}>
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
            <button key={role} disabled={busy} onClick={() => signInDemo(role)}>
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
