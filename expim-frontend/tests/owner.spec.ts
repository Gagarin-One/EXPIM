import { test, expect, type Page } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.EXPIM_URL ?? "http://127.0.0.1:3000",
});
async function login(page: Page, url: string) {
  await page.goto(url);
  await page.getByRole("button", { name: "Собственник" }).click();
  await page.locator("h1").waitFor();
}
test("Площадка, SKU, журнал, возврат к товару", async ({ page }) => {
  await login(
    page,
    "/analytics/marketplaces/wb?from=2025-12-01&to=2025-12-07&sku=A",
  );
  const nav = page.getByRole("navigation");
  await expect(page.locator(".metrics strong").first()).toHaveText("200 ₽");
  await nav.getByText("Финансы").click();
  await expect(page.locator(".pnl [data-code=revenue] td").first()).toHaveText(
    "1 500 ₽",
  );
  await page.getByRole("button", { name: "Комиссия ↗" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.reload();
  await expect(page.getByLabel("Статья расхода")).toHaveValue("Комиссия");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Отчёт", exact: true }).click();
  await page.getByText("WB ×").click();
  await expect(page.locator(".pnl [data-code=revenue] td").first()).toHaveText(
    "4 500 ₽",
  );
  await nav.getByText("Продажи").click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.locator("tbody a").first().click();
  await page.getByText("← Продажи").click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
});
test("Календарные интервалы и обе линии графика", async ({ page }) => {
  await login(page, "/?from=2025-01-02&to=2025-12-06");
  await expect(page.locator(".trend svg text")).toHaveCount(12);
  await page.getByRole("button", { name: "Выручка за 12.2025" }).click();
  await expect(page.locator(".sliceSummary")).toContainText("4 500 ₽");
  await expect(page.locator(".sliceRow")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await page.getByRole("navigation").getByText("Склад").click();
  await page.getByText("Движения за 06.12.2025").click();
  await expect(page).toHaveURL(/start=2025-12-06/);
});
test("Отмена не теряет цену, пустой период не показывает таблицы", async ({
  page,
}) => {
  await login(page, "/sales");
  await page.getByText("Новая продажа").click();
  await page.getByRole("dialog").getByText("Товар А").click();
  await page.getByLabel("Цена за единицу").fill("1234");
  await page.keyboard.press("Escape");
  await page.getByText("Продолжить заполнение").click();
  await expect(page.getByLabel("Цена за единицу")).toHaveValue("1234");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Отменить ввод", exact: true })
    .click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.goto("/finance?from=2025-01-01&to=2025-01-02");
  await expect(page.getByText("Изменить период")).toBeVisible();
  await expect(page.locator("table")).toHaveCount(0);
});
