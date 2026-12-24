export const format = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 2,
});

export const money = (n: string | number) => format.format(Number(n)) + " ₽";
