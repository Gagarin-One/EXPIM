export const margin = (n: string | null) =>
  n === null ? "—" : n.replace(".", ",") + "%";

export const date = (v: string) =>
  new Date(v + "T00:00:00").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
