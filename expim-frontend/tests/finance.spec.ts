import { test, expect } from "@playwright/test";
const baseURL = process.env.EXPIM_URL ?? "http://127.0.0.1:3000";
test.use({ channel: "chrome", baseURL });
test.beforeEach(async ({ page }) => {
  await page.goto("/finance");
  await page.getByRole("button", { name: "Собственник" }).click();
  await expect(page.getByText("Прибыли и убытки")).toBeVisible();
});
test("От отчёта до проводок", async ({ page }) => {
  await expect(page.locator(".pnl [data-code=profit] td").first()).toHaveText(
    "1 610 ₽",
  );
  const journalRows = page.locator(".financePanel table.operations tbody");
  await page.screenshot({ path: "/tmp/expim-finance.png", fullPage: true });
  await page.getByRole("button", { name: /Комиссия ↗/ }).click();
  await expect(journalRows).toContainText("Комиссия");
  await page.getByRole("button", { name: "Код счёта" }).click();
  await page.getByLabel("Поиск · Код счёта").fill("логис");
  await page.getByRole("button", { name: /5300.*Логистика/ }).click();
  await page.getByText("Применить").click();
  await expect(
    page.getByText("Нет записей по выбранным условиям"),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "План счетов" }).click();
  await page.getByLabel("Категория").selectOption("expense");
  await page.getByRole("button", { name: /Комиссия ↗/ }).click();
  await expect(journalRows).toContainText("Комиссия");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("Закрытие и снимок", async ({ page }) => {
  test.skip(
    process.env.EXPIM_WRITE_TEST !== "isolated" ||
      baseURL !== "http://127.0.0.1:34617",
    "Только одноразовый стенд",
  );
  await page.getByRole("button", { name: "Периоды" }).click();
  await page.getByText("Закрыть период").click();
  await page.locator("dialog input[type=date]").fill("2025-12-07");
  await page.getByText("Подтвердить закрытие").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByText("Подтвердить закрытие").click();
  await expect(page.locator("tbody")).toContainText("1 610 ₽");
});

test("Общий отчёт, расход, продажа, FIFO и поступление", async ({ page }) => {
  await expect(page.getByText("Операции · 6")).toBeVisible();
  await page.getByRole("button", { name: "Расход ↗" }).first().click();
  await expect(
    page.getByRole("dialog", { name: "Детали операции" }),
  ).toContainText("Комиссия");
  await page.getByText("Открыть продажу ↗").click();
  await expect(page.getByRole("dialog", { name: /Продажа №/ })).toContainText(
    "2 400 ₽",
  );
  await page.getByText("Партии FIFO").click();
  await expect(
    page.getByRole("dialog", { name: "Себестоимость FIFO" }),
  ).toContainText("1 200 ₽");
  await page
    .getByRole("button", { name: /Поступление ·/ })
    .first()
    .click();
  await expect(
    page.getByRole("dialog", { name: /Поступление №/ }),
  ).toContainText("3 000 ₽");
  for (let i = 0; i < 4; i++) await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /Комиссия ↗/ }).click();
  await page.locator("tbody .ledgerLink").first().click();
  await expect(page.locator(".traceRow[data-focus=true]")).toContainText(
    "Комиссия",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Статья расхода")).toHaveValue("Комиссия");
  await page.goto("/?from=2025-12-01&to=2025-12-04");
  await expect(
    page.getByText(/нет продаж, возвратов и расходов/),
  ).toBeVisible();
  await expect(page.locator(".metrics strong").last()).toHaveText("6 800 ₽");
});
test("Сравнение и проводки прошлого периода", async ({ page }) => {
  await page.goto("/finance?from=2025-12-07&to=2025-12-07");
  const amounts = page.locator(".pnl [data-code=profit] td");
  await expect(amounts).toHaveText(["760 ₽", "200 ₽", "+560 ₽"]);
  await amounts.nth(1).getByRole("button").click();
  await expect(page.locator(".sliceRow")).toHaveCount(5);
  await expect(page.locator(".sliceRow").first()).toContainText("06.12.2025");
  await page.goto("/?from=2025-12-06&to=2025-12-06");
  await expect(
    page.locator(".metrics small").first().locator(".negative"),
  ).toHaveText("-450 ₽");
});

test("Выбор и сброс статьи прямо в проводках", async ({ page }) => {
  await expect(page.locator(".pnl thead th")).toHaveCount(2);
  await expect(page.locator(".baseline")).toHaveCount(0);
  await page.getByRole("button", { name: "Проводки", exact: true }).click();
  const field = page.getByLabel("Статья расхода");
  const apply = page.getByText("Применить");
  await field.selectOption("Логистика");
  await apply.click();
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await expect(
    page.locator("tbody tr").filter({ hasText: "Логистика" }),
  ).toHaveCount(3);
  await field.selectOption("");
  await apply.click();
  await expect(page.locator("tbody")).toContainText("Комиссия");
});

test("Поиск счёта и выбор нескольких SKU на телефоне", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Проводки").click();
  await button("Код счёта").click();
  await page.getByLabel("Поиск · Код счёта").fill("5300");
  await page.locator("[data-option]").filter({ hasText: "Логистика" }).click();
  await button("SKU").click();
  const field = page.getByLabel("Поиск · SKU");
  await field.fill("Товар А");
  await page.locator("[data-option]").filter({ hasText: "Товар А" }).click();
  await button("Готово · 1").click();
  await button("Применить").click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.locator(".journalToggle").click();
  await button("SKU").click();
  await field.fill("B");
  await page.locator("[data-option]").filter({ hasText: "Товар Б" }).click();
  await button("Готово · 2").click();
  await button("Применить").click();
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await page.locator(".journalToggle").click();
  await button("SKU").click();
  await button("Все SKU").click();
  await button("Код счёта").click();
  await button("Все счета").click();
  await button("Применить").click();
  await expect(page.locator("tbody")).toContainText("Комиссия");
});
