import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.EXPIM_URL ?? "http://127.0.0.1:3000",
});
test("Журнал продаж, фильтр, партии и мобильная форма", async ({ page }) => {
  await page.goto("/sales");
  await page.getByRole("button", { name: "Собственник" }).click();
  await page.getByRole("button", { name: /Фильтры/ }).click();
  await page.getByLabel("Площадка").selectOption("Ozon");
  await page
    .getByPlaceholder("Товар, SKU, ID карточки или поставщик")
    .fill("Ozon-A");
  await page.getByText("Применить").click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "FIFO" }).click();
  const modal = page.getByRole("dialog");
  await expect(modal.locator(".productLine")).toHaveCount(2);
  await expect(modal).toContainText("800 ₽");
  await expect(modal).toContainText("1 000 ₽");
  await expect(modal).toContainText("1 800 ₽");
  await page.screenshot({ path: "/tmp/expim-fifo.png" });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Новая продажа" }).click();
  await modal.getByRole("button", { name: /Товар А/ }).click();
  await modal.getByRole("button", { name: "Карточка маркетплейса" }).click();
  await page.locator("[data-option]").filter({ hasText: "Ozon-A" }).click();
  await expect(modal.locator("input[name=warehouse]")).not.toHaveValue("");
  await modal.getByLabel("Цена за единицу").fill("1500");
  await page.screenshot({ path: "/tmp/expim-sale-form.png" });
  expect(await modal.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  await page.keyboard.press("Escape");
});
test("Изолированное проведение и повтор после потери ответа", async ({
  page,
  baseURL,
}) => {
  test.skip(
    process.env.EXPIM_WRITE_TEST !== "isolated" ||
      baseURL !== "http://127.0.0.1:34617",
    "Только одноразовый стенд",
  );
  await page.goto("/receipts");
  await page.getByRole("button", { name: "Собственник" }).click();
  await page.getByRole("button", { name: "Новое поступление" }).click();
  const modal = page.getByRole("dialog");
  await modal.getByRole("button", { name: /Товар А/ }).click();
  await modal.getByLabel("Количество").fill("2");
  await modal.getByLabel("Цена за единицу").fill("1100,00");
  await modal.locator("[name=at]").fill("2025-12-07T16:00");
  await page.route(
    "**/api/v1/receipts/",
    async (route) => {
      if (route.request().method() === "POST") {
        await route.fetch();
        await route.abort();
      } else await route.continue();
    },
    { times: 1 },
  );
  const save = modal.getByRole("button", { name: "Провести поступление" });
  await save.click();
  await expect(modal.getByRole("alert")).toContainText("Ответ сервера");
  await save.click();
  await expect(page.locator("p.notice[role=status]")).toContainText(
    "Поступление проведено",
  );
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.getByRole("link", { name: "Продажи", exact: true }).click();
  await page.getByRole("button", { name: "Новая продажа" }).click();
  await modal.getByRole("button", { name: /Товар А/ }).click();
  await modal.getByRole("button", { name: "Карточка маркетплейса" }).click();
  await page.locator("[data-option]").filter({ hasText: "Ozon-A" }).click();
  await modal.getByLabel("Количество").fill("20");
  await modal.getByLabel("Цена за единицу").fill("1500");
  await modal.getByLabel("Комиссия").fill("100");
  await modal.getByRole("button", { name: "Провести продажу" }).click();
  await expect(modal.getByRole("alert")).toContainText("Недостаточно");
  await modal.getByLabel("Количество").fill("2");
  await modal.getByRole("button", { name: "Провести продажу" }).click();
  await expect(page.locator("p.notice[role=status]")).toContainText(
    "Продажа проведена",
  );
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.getByRole("button", { name: "FIFO" }).first().click();
  await expect(modal.locator(".productLine")).toHaveCount(2);
  await expect(modal).toContainText("1 100 ₽");
  await expect(modal).toContainText("2 100 ₽");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Обзор" }).click();
  await expect(page.locator(".metrics strong").first()).toHaveText("2 410 ₽");
  await expect(page.locator(".metrics strong").last()).toHaveText("2 900 ₽");
});
