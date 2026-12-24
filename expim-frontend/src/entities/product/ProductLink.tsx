import { remember, sectionUrl } from "@/shared/navigation/routes";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

export function ProductLink({
  id,
  sku,
  children,
  className = "rowProduct",
}: {
  id: string;
  sku?: string;
  children: ReactNode;
  className?: string;
}) {
  const path = usePathname();
  const params = useSearchParams().toString();
  const q = new URLSearchParams(
    sectionUrl(path, "/finance", params).split("?")[1] || "",
  );
  q.set("back", path + (params ? "?" + params : ""));
  q.set("source", q.get("scopeMarket") || "");
  q.delete("scopeMarket");
  if (sku) q.set("sku", sku);
  return (
    <Link
      prefetch={false}
      href={"/products/" + id + "?" + q}
      className={className}
      onNavigate={remember}
    >
      {children}
    </Link>
  );
}
