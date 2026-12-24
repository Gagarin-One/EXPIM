import type { Identity } from "@/core/shell/sections";
import { resolveSection, sections } from "@/core/shell/sections";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

export type ShellProps = {
  children: React.ReactNode;
  user: Identity;
  role: string;
  exit: () => void;
  error: string;
};

export function useNavigation({ user }: ShellProps) {
  const router = useRouter();
  const [pending, startNavigation] = useTransition();
  const navigate = (url: string) => startNavigation(() => router.push(url));
  const path = usePathname();
  const params = useSearchParams().toString();
  const links = sections.filter((s) =>
    user.permissions.includes("access." + s.permission),
  );
  const page = resolveSection(links, path);
  const [open, toggle] = useState(false);
  const [narrow, setNarrow] = useState(
    () => window.matchMedia("(max-width:900px)").matches,
  );
  const trigger = useRef<HTMLButtonElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  const overlay = open && narrow;
  useEffect(() => {
    const query = window.matchMedia("(max-width:900px)");
    const update = () => setNarrow(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!overlay) return;
    const origin = trigger.current;
    dismiss.current?.focus({ preventScroll: true });
    return () => origin?.focus({ preventScroll: true });
  }, [overlay]);
  return {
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
  };
}
