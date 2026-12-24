export function initial(demo: boolean, params = location.search) {
  const q = new URLSearchParams(params);
  if (q.has("from") || q.has("to"))
    return { from: q.get("from") || "", to: q.get("to") || "" };
  return demo ? { from: "2025-12-01", to: "2025-12-07" } : { from: "", to: "" };
}
