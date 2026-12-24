import type { components } from "@/api/schema";
import { Catalog, ProductScreen } from "@/features/catalog";
import { Documents } from "@/features/documents";
import { Finance } from "@/features/finance";
import { Inventory } from "@/features/inventory";
import { Overview } from "@/features/reports";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Box,
  Boxes,
  ChartNoAxesColumn,
  Coins,
} from "lucide-react";
import type { ReactNode } from "react";

export type Identity = components["schemas"]["Identity"];

export type Section = {
  path: string;
  name: string;
  icon: LucideIcon;
  permission: string;
  aliases?: Record<string, string>;
  children?: boolean;
  render: (user: Identity, path: string, params: string) => ReactNode;
};

export const sections: readonly Section[] = [
  {
    path: "/",
    name: "Обзор",
    icon: ChartNoAxesColumn,
    permission: "financial",
    aliases: {
      "/analytics/marketplaces/ozon": "Ozon",
      "/analytics/marketplaces/wb": "WB",
    },
    render: (user, path) => (
      <Overview
        key={path}
        owner={user.username}
        demo={user.demo}
        finance={false}
      />
    ),
  },
  {
    path: "/products",
    name: "Товары",
    icon: Box,
    permission: "catalog_read",
    children: true,
    render: (user, path, params) =>
      path === "/products" ? (
        <Catalog />
      ) : (
        <ProductScreen
          key={path}
          id={path.split("/")[2]}
          user={user}
          back={origin(params)}
        />
      ),
  },
  {
    path: "/receipts",
    name: "Поступления",
    icon: ArrowDownToLine,
    permission: "purchases",
    render: (user) => <Documents key="receipts" sale={false} user={user} />,
  },
  {
    path: "/sales",
    name: "Продажи",
    icon: ArrowUpFromLine,
    permission: "sales",
    render: (user) => <Documents key="sales" sale user={user} />,
  },
  {
    path: "/inventory",
    name: "Склад",
    icon: Boxes,
    permission: "stock_read",
    render: (user) => <Inventory user={user} />,
  },
  {
    path: "/finance",
    name: "Финансы",
    icon: Coins,
    permission: "financial",
    render: (user) => <Finance owner={user.username} demo={user.demo} />,
  },
];

export function resolveSection(links: readonly Section[], path: string) {
  return (
    links.find((s) => s.path === path) ??
    links.find((s) => s.aliases && Object.hasOwn(s.aliases, path)) ??
    links.find((s) => s.children && path.startsWith(s.path + "/")) ??
    links.find((s) => s.path === "/") ??
    links.find((s) => s.path === "/inventory")
  );
}

export function origin(params: string) {
  const url = new URLSearchParams(params).get("back") ?? "";
  const path = url.split("?")[0];
  const section = sections.find((s) => s.path === path);
  if (section)
    return { url, name: path === "/products" ? "Каталог" : section.name };
  for (const s of sections)
    if (s.aliases && Object.hasOwn(s.aliases, path))
      return { url, name: s.aliases[path] };
  return { url: "/products", name: "Каталог" };
}
