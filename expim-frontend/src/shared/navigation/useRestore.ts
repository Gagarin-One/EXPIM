import { scrollKey } from "@/shared/navigation/routes";
import { useEffect } from "react";

export function useRestore(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const key = scrollKey();
    let y;
    try {
      y = sessionStorage.getItem(key);
    } catch {
      return;
    }
    if (y === null) return;
    const id = requestAnimationFrame(() => {
      window.scrollTo(0, Number(y));
      sessionStorage.removeItem(key);
    });
    return () => cancelAnimationFrame(id);
  }, [ready]);
}
