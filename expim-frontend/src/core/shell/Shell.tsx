"use client";
import type { Identity, Section } from "@/core/shell/sections";
import type { ShellProps } from "@/core/shell/useNavigation";
import { useNavigation } from "@/core/shell/useNavigation";
import { sectionUrl } from "@/shared/navigation/routes";
import { LogOut, Menu, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useContext } from "react";

export const Session = createContext<{
  user: Identity;
  page: Section | undefined;
} | null>(null);

export function Shell(props: ShellProps) {
  const { children, user, role, exit, error } = props;
  const {
    pending,
    navigate,
    path,
    params,
    links,
    page,
    open,
    toggle,
    trigger,
    dismiss,
    overlay,
  } = useNavigation(props);
  return (
    <div
      className="shell"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <button
        className="mobile"
        ref={trigger}
        inert={overlay}
        aria-controls="sections"
        aria-label="Открыть меню EXPIM"
        onClick={() => toggle(!open)}
        aria-expanded={open}
      >
        <Menu /> EXPIM
      </button>
      {overlay && (
        <div
          className="drawerShade"
          aria-hidden="true"
          onClick={() => toggle(false)}
        />
      )}
      <aside
        id="sections"
        role={overlay ? "dialog" : undefined}
        aria-modal={overlay || undefined}
        aria-label="Разделы EXPIM"
        className={overlay ? "opened" : ""}
      >
        {overlay && (
          <div className="drawerTop">
            EXPIM
            <button
              ref={dismiss}
              aria-label="Закрыть меню EXPIM"
              onClick={() => toggle(false)}
            >
              <X />
            </button>
          </div>
        )}
        <div className="brand">EXPIM</div>
        <nav>
          {links.map(({ name, icon: Icon, path: target }) => {
            const url = sectionUrl(path, target, params);
            return (
              <a
                key={target}
                href={url}
                aria-current={page?.path === target ? "page" : undefined}
                onClick={(e) => {
                  if (
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0
                  )
                    return;
                  e.preventDefault();
                  toggle(false);
                  if (path !== target) navigate(url);
                }}
              >
                <Icon size={21} />
                {name}
              </a>
            );
          })}
        </nav>
        <div className="account">
          <h2>{role}</h2>
          <small>
            {user.demo ? "Демо · " : ""}
            {user.username}
          </small>
          <button
            onClick={() => {
              toggle(false);
              exit();
            }}
          >
            <LogOut size={18} />
            Выйти
          </button>
        </div>
      </aside>
      <div className="content" inert={pending || overlay} aria-busy={pending}>
        {error && <p role="alert">{error}</p>}
        <Session.Provider value={{ user, page }}>{children}</Session.Provider>
      </div>
    </div>
  );
}

export function Screen() {
  const session = useContext(Session);
  const path = usePathname();
  const params = useSearchParams().toString();
  if (!session) return null;
  const { user, page } = session;
  return page ? (
    page.render(user, path, params)
  ) : (
    <>
      <h1>Профиль</h1>
      <a href="/api/v1/docs/">Документация API ↗</a>
    </>
  );
}
