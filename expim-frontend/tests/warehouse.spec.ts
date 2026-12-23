import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.EXPIM_URL ?? "http://127.0.0.1:3000",
});
test("Склад, партии и поиск по названию", async ({ page }) => {
  await page.goto("/inventory");
  await page.getByRole("button", { name: "Собственник" }).click();
  await expect(page.locator(".metrics strong")).toHaveText([
    "4",
    "0",
    "4",
    "2 800 ₽",
  ]);
  await page.screenshot({ path: "/tmp/expim-inventory.png" });
  await page.getByRole("button", { name: "Фильтры" }).click();
  await page.getByLabel("Поиск товара").fill("Товар А");
  await page.getByText("Применить").click();
  await expect(page.locator(".metrics strong")).toHaveText([
    "1",
    "0",
    "1",
    "1 000 ₽",
  ]);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByText("Партии FIFO").click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("1 000 ₽");
  await page.getByText("Движения", { exact: true }).click();
  await page.getByRole("button", { name: "Фильтры" }).click();
  await page.getByRole("combobox", { name: "Операция" }).selectOption("sale");
  await page.locator("[name=from]").fill("2025-12-06");
  await page.getByText("Применить").click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("Продажа");
  await page.reload();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("Сбросить", { exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "/tmp/expim-stock-mobile.png",
    fullPage: true,
  });
});
test("Изолированный резерв, продажа, снятие и перемещение", async ({
  page,
  baseURL,
}) => {
  test.skip(
    process.env.EXPIM_WRITE_TEST !== "isolated" ||
      baseURL !== "http://127.0.0.1:34617",
    "Только одноразовый стенд",
  );
  await page.goto("/inventory");
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Собственник");
  await click("Новый склад");
  await page.getByLabel("Код склада").fill("МСК-02");
  await click("Создать склад");
  await expect(page.locator("p.notice[role=status]")).toContainText(
    "Склад создан",
  );
  const row = page
    .locator("tbody tr")
    .filter({ hasText: "Товар Б" })
    .filter({ hasText: "DEMO" });
  await row.getByText("В резерв").click();
  await page.getByLabel("Количество, шт.").fill("2");
  await click("Провести");
  await expect(page.locator(".metrics strong")).toHaveText([
    "4",
    "2",
    "2",
    "2 800 ₽",
  ]);
  await click("Снять");
  await click("Провести");
  await expect(page.locator(".metrics strong")).toHaveText([
    "4",
    "1",
    "3",
    "2 800 ₽",
  ]);
  await click("Продать");
  await page.getByRole("button", { name: "Карточка маркетплейса" }).click();
  await page.locator("[data-option]").filter({ hasText: "Ozon-B" }).click();
  await page.getByLabel("Цена за единицу").fill("1200");
  await click("Провести продажу");
  await expect(page.locator(".metrics strong")).toHaveText([
    "3",
    "0",
    "3",
    "2 200 ₽",
  ]);
  await expect(page.getByText("Активных резервов нет")).toBeVisible();
  await click("Остатки");
  await row.getByText("Переместить").click();
  await page.getByRole("button", { name: "Склад назначения" }).click();
  await page.locator("[data-option]").filter({ hasText: "МСК-02" }).click();
  await click("Провести");
  await expect(page.locator("p.notice[role=status]")).toContainText(
    "Перемещение",
  );
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await click("Партии FIFO");
  await expect(
    page.locator("tbody tr").filter({ hasText: "МСК-02" }),
  ).toContainText("600 ₽");
  await expect(page.locator(".metrics strong")).toHaveText([
    "3",
    "0",
    "3",
    "2 200 ₽",
  ]);
});
