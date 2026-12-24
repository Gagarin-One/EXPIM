export const stamp = (t: string) =>
  new Date(t).toLocaleString("ru-RU", {
    timeZone: "Europe/Moscow",
    dateStyle: "short",
    timeStyle: "short",
  });

export const price = (v: string) =>
  Number(v).toLocaleString("ru-RU", { maximumFractionDigits: 6 }) + " ₽";
