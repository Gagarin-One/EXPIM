import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.EXPIM_URL ?? "http://127.0.0.1:3000",
});
test("Проверка прав через Caddy", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Собственник", "Финансист", "Кладовщик"]) {
    await page.getByRole("button", { name }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/^Остатки/).first()).toBeVisible();
    const finance = name !== "Кладовщик";
    await expect(page.getByText("Формирование прибыли")).toHaveCount(
      finance ? 1 : 0,
    );
    expect((await page.request.get("/api/v1/reports/profit/")).status()).toBe(
      finance ? 200 : 403,
    );
    await page.reload();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Выйти" }).click();
    await expect(
      page.getByRole("heading", { name: "Вход в систему" }),
    ).toBeVisible();
    expect((await page.request.get("/api/v1/reports/profit/")).status()).toBe(
      403,
    );
  }
});
test("Период, фильтр площадки и мобильный обзор", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Собственник" }).click();
  const kpi = page.locator(".metrics strong").first();
  await expect(kpi).toHaveText("1 610 ₽");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "/tmp/expim-desktop.png", fullPage: true });
  await page.getByRole("link", { name: /WB/ }).click();
  await expect(kpi).toHaveText("200 ₽");
  await page.getByText("← Все площадки").click();
  await expect(kpi).toHaveText("1 610 ₽");
  await page.locator(".calendar").click();
  await page.locator("[name=from]").fill("2025-12-06");
  await page.locator("[name=to]").fill("2025-12-06");
  await page.getByText("Применить").click();
  await expect(kpi).toHaveText("200 ₽");
  await expect(page.locator(".metrics strong").last()).toHaveText("4 000 ₽");
  await page.reload();
  await expect(kpi).toHaveText("200 ₽");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "/tmp/expim-mobile.png", fullPage: true });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("Аналитика Ozon, выбор графика и перенос SKU", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto("/");
  await page.getByRole("button", { name: "Собственник" }).click();
  await page.getByRole("link", { name: /Ozon/ }).click();
  await expect(page).toHaveURL(/marketplaces\/ozon/);
  const profit = page.locator(".metrics strong").first();
  await expect(profit).toHaveText("1 410 ₽");
  await expect(page.getByText("Операции · 4")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "/tmp/expim-ozon.png", fullPage: true });
  await page.getByLabel("Вид динамики").selectOption("Столбцы");
  await page.getByLabel("Вид формирования прибыли").selectOption("Круговая");
  await page.reload();
  await expect(page.getByLabel("Вид динамики")).toHaveValue("Столбцы");
  await expect(page.getByLabel("Вид формирования прибыли")).toHaveValue(
    "Круговая",
  );
  await page.locator(".calendar").click();
  await page.getByRole("button", { name: "SKU", exact: true }).click();
  await page.locator("[data-option]").getByText("A", { exact: true }).click();
  await page.getByText("Готово · 1").click();
  await page.getByText("Применить").click();
  await expect(profit).toHaveText("650 ₽");
  await page.getByText("WB →").click();
  await expect(page).toHaveURL(/marketplaces\/wb.*sku=A/);
  await expect(profit).toHaveText("200 ₽");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page
        .locator(".trend .scroll")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    )
    .toBe(0);
  await page.screenshot({ path: "/tmp/expim-wb.png", fullPage: true });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByText("← Все площадки").click();
  await expect(profit).toHaveText("850 ₽");
  await page.locator(".calendar").click();
  await page.getByRole("button", { name: "SKU", exact: true }).click();
  await page.locator("[data-option]").getByText("B", { exact: true }).click();
  await page.getByText("Готово · 2").click();
  await page.getByText("Применить").click();
  await expect(profit).toHaveText("1 610 ₽");
  await page.locator(".calendar").click();
  await page.getByText("Сбросить все").click();
  await expect(page.locator(".filters button")).toHaveCount(0);
});
test("Периоды, порог маржи и вычеты в трёх представлениях", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Собственник" }).click();
  const panel = page.locator(".graph");
  const mode = page.getByLabel("Вид формирования прибыли");
  await expect(mode).toHaveValue("Круговая");
  await expect(mode.locator("option")).toHaveText([
    "Круговая",
    "Каскад",
    "Столбцы",
  ]);
  await mode.selectOption("Каскад");
  await page.reload();
  await expect(mode).toHaveValue("Каскад");
  await expect(panel.locator(".plot strong.negative")).toHaveCount(4);
  await page.locator(".calendar").click();
  await page.getByRole("button", { name: "30 дней", exact: true }).click();
  const from = await page.locator("[name=from]").inputValue();
  const to = await page.locator("[name=to]").inputValue();
  expect((Date.parse(to) - Date.parse(from)) / 86400000).toBe(29);
  await page.getByText("Демо · 1–7 дек.").click();
  await page.locator("[name=minMargin]").fill("25");
  await page.screenshot({ path: "/tmp/expim-dates.png" });
  await page.getByText("Применить").click();
  await expect(page.locator(".metrics .negative")).toHaveText("23,33%");
  await expect(page.locator(".products .negative")).toHaveText("18,89%");
  await page.reload();
  await expect(page.locator(".metrics .negative")).toHaveCSS(
    "color",
    "rgb(255, 153, 147)",
  );
  await mode.selectOption("Столбцы");
  await expect(panel.locator(".track .loss")).toHaveCount(4);
  expect(
    await panel.locator(".track .bar").evaluateAll((bars) =>
      bars.every((bar) => {
        const b = bar.getBoundingClientRect(),
          t = bar.parentElement!.getBoundingClientRect();
        return (
          b.left >= t.left &&
          b.right <= t.right + 1 &&
          b.top >= t.top &&
          b.bottom <= t.bottom + 1
        );
      }),
    ),
  ).toBe(true);
  await panel.screenshot({ path: "/tmp/expim-bars.png" });
  await mode.selectOption("Круговая");
  await expect(panel.locator(".ringLegend b")).toHaveText([
    "57,97 %",
    "10 %",
    "4,78 %",
    "3,91 %",
    "23,33 %",
  ]);
  await expect(panel.locator(".ring")).toContainText("6 900 ₽");
  await panel.screenshot({ path: "/tmp/expim-ring.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => panel.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBe(0);
  await panel.screenshot({ path: "/tmp/expim-ring-mobile.png" });
  await page.locator(".calendar").click();
  await page.getByText("Сбросить все").click();
  await expect(page.locator(".metrics strong")).toHaveCount(4);
  await expect(page.locator(".metrics .negative")).toHaveCount(0);
});
test("Товар А из сводки, фильтры и каталог", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto("/");
  await page.getByRole("button", { name: "Собственник" }).click();
  await page.getByRole("link", { name: "Товар А", exact: true }).click();
  await expect(page).toHaveURL(/products\/[^?]+\?from=2025-12-01/);
  const profit = page.locator(".metrics strong").first();
  await expect(profit).toHaveText("850 ₽");
  await expect(page.locator(".productPanels")).toContainText("800 ₽ / шт.");
  await expect(page.locator(".productPanels")).toContainText("1 000 ₽ / шт.");
  await expect(page.getByText("Операции · 4")).toBeVisible();
  await page.screenshot({ path: "/tmp/expim-product.png", fullPage: true });
  await page.locator(".channels").getByRole("button", { name: "Ozon" }).click();
  await expect(profit).toHaveText("650 ₽");
  await page.locator(".channels").getByRole("button", { name: "WB" }).click();
  await expect(profit).toHaveText("200 ₽");
  await page.reload();
  await expect(profit).toHaveText("200 ₽");
  await page.locator(".calendar").click();
  await page.locator("[name=from]").fill("2025-12-06");
  await page.getByText("Применить").click();
  await expect(page.getByText("За период поступлений нет")).toBeVisible();
  await page.getByText("← Обзор").click();
  await expect(page.locator("h1")).toHaveText("Обзор бизнеса");
  await page.getByRole("navigation").getByText("Товары").click();
  await page.getByLabel("Поиск товаров").fill("Ozon-B");
  await expect(page.locator("a.catalogItem")).toHaveCount(1);
  await expect(page.locator("a.catalogItem")).toContainText("Товар Б");
  await page.getByLabel("Площадка").selectOption("Ozon");
  await page.locator("a.catalogItem").click();
  await expect(page.getByRole("heading", { name: "Товар Б" })).toBeVisible();
  await expect(page.locator(".channels [aria-pressed=true]")).toHaveText(
    "Ozon",
  );
  await expect(profit).toHaveText("760 ₽");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".productLine").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("Кладовщику видны остатки товара без финансов", async ({ page }) => {
  await page.goto("/products");
  await page.getByRole("button", { name: "Кладовщик" }).click();
  await page.locator("a.catalogItem").first().click();
  await expect(page.getByText("Остатки сейчас")).toBeVisible();
  await expect(page.locator(".productLine")).toContainText("Доступно");
  await expect(page.locator(".content")).not.toContainText("₽");
  await expect(page.locator(".metrics")).toHaveCount(0);
});
