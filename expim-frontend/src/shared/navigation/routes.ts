export function sectionUrl(path: string, target: string, params: string) {
  const src = new URLSearchParams(params);
  if (path === target) return path + "?" + params;
  const dest = new URLSearchParams();
  if (src.get("view") === "Проводки") {
    if (src.has("jStart")) src.set("from", src.get("jStart")!);
    if (src.has("jEnd")) src.set("to", src.get("jEnd")!);
    if (src.has("jCustom")) {
      src.delete("sku");
      src.getAll("jSku").forEach((v) => src.append("sku", v));
    }
  }
  const market = path.endsWith("/ozon")
    ? "Ozon"
    : path.endsWith("/wb")
      ? "WB"
      : src.get("scopeMarket") ||
        src.get("saleMarket") ||
        src.get("source") ||
        src.get("channel");
  const articles = src.getAll(
    path === "/products"
      ? "catalogSku"
      : path === "/inventory"
        ? "stockSku"
        : path === "/sales" || path === "/receipts"
          ? "docSku"
          : "sku",
  );
  if (target !== "/inventory") {
    for (const key of ["from", "to", "minMargin"])
      if (src.has(key)) dest.set(key, src.get(key)!);
  }
  if (target === "/inventory" && src.get("to"))
    dest.set("asOf", src.get("to")!);
  if (market && ["WB", "Ozon"].includes(market)) {
    if (target === "/finance") dest.set("scopeMarket", market);
    if (target === "/sales") dest.set("saleMarket", market);
    if (target === "/products") dest.set("channel", market);
  }
  const key =
    target === "/inventory"
      ? "stockSku"
      : target === "/products"
        ? "catalogSku"
        : target === "/sales" || target === "/receipts"
          ? "docSku"
          : "sku";
  if (articles.length === 1 || key === "sku" || key === "docSku")
    for (const a of articles) dest.append(key, a);
  else if (articles.length > 1) dest.set("allArticles", "1");
  return target + (dest.size ? "?" + dest : "");
}

export function scrollKey() {
  const params = new URLSearchParams(location.search);
  if (location.pathname === "/finance")
    for (const key of [...params.keys()])
      if (
        ![
          "sku",
          "from",
          "to",
          "minMargin",
          "scopeMarket",
          "reportPage",
        ].includes(key)
      )
        params.delete(key);
  params.sort();
  return "expim:scroll:" + location.pathname + "?" + params;
}

export function remember() {
  try {
    sessionStorage.setItem(scrollKey(), String(scrollY));
  } catch {}
}
