import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.EXPIM_URL ?? "http://127.0.0.1:3000",
});
test("Адаптивность разделов, вкладок и диалогов", async ({ page }, info) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const check = async (name: string) => {
    if (process.env.EXPIM_PREVIEW) await page.waitForLoadState("networkidle");
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
      });
      const overflow = await page.evaluate(() => {
        const root =
          document.querySelector("dialog[open]") ?? document.documentElement;
        return [
          root,
          ...root.querySelectorAll(
            ".panel,header,.row,.channels,button,.metrics,.ringLayout,.line,.dates,fieldset,.entryFields,.productLine",
          ),
        ]
          .filter(
            (el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2,
          )
          .map(
            (el) =>
              el.tagName +
              "." +
              el.className +
              " +" +
              (el.scrollWidth - el.clientWidth),
          );
      });
      if (overflow.length)
        errors.push(name + " " + width + " " + overflow.join(","));
      if (process.env.EXPIM_PREVIEW)
        await page.screenshot({
          path: info.outputPath(name + "-" + width + ".png"),
          animations: "disabled",
          caret: "hide",
          fullPage: true,
        });
    }
  };
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Собственник").waitFor();
  await check("login");
  await button("Собственник").click();
  await page.getByText("Операции · 6").waitFor();
  await check("overview");
  await page.setViewportSize({ width: 390, height: 812 });
  await button("Открыть меню EXPIM").click();
  await check("navigation");
  await page.setViewportSize({ width: 390, height: 812 });
  await button("Закрыть меню EXPIM").click();
  await page.locator("header .calendar").click();
  await check("filters");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Товар А" }).click();
  await page.locator(".productPanels").waitFor();
  await check("product");
  for (const path of [
    "analytics/marketplaces/ozon",
    "analytics/marketplaces/wb",
    "products",
    "receipts",
    "sales",
    "inventory",
    "finance",
  ]) {
    await page.goto("/" + path);
    await page.locator("h1").waitFor();
    if (path === "finance") await page.locator(".pnl").waitFor();
    else
      await page
        .getByText(/Товар А|Операции ·/)
        .first()
        .waitFor();
    await check(path.split("/").pop()!);
    const tabs =
      path === "inventory"
        ? ["Партии FIFO", "Резервы", "Движения"]
        : path === "finance"
          ? ["Проводки", "План счетов", "Периоды"]
          : [];
    for (const [i, t] of tabs.entries()) {
      await button(t).click();
      await page.locator(".skeleton").first().waitFor({ state: "hidden" });
      await check(path + i);
    }
    const action = (
      {
        sales: "Новая продажа",
        receipts: "Новое поступление",
        inventory: "Новый склад",
        finance: "Закрыть период",
      } as Record<string, string>
    )[path];
    if (action) {
      await button(action).click();
      await page.getByRole("dialog").waitFor();
      if (path === "receipts" || path === "sales") {
        await page
          .getByRole("dialog")
          .getByRole("button", { name: /Товар А/ })
          .click();
        await page.getByLabel("Цена за единицу").waitFor();
      }
      await check(path + "Form");
      await page.keyboard.press("Escape");
    }
  }
  expect(errors).toEqual([]);
});

test("Мобильная навигация, поиск и четыре вида динамики", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Финансист" }).click();
  const menu = page.getByRole("button", { name: "Открыть меню EXPIM" });
  await menu.click();
  await page.getByRole("navigation").getByText("Товары").click();
  await expect(menu).toBeVisible();
  await page.getByLabel("Поиск товаров").fill("Ozon-B");
  await expect(page.locator("a.catalogItem")).toHaveCount(1);
  await page.locator("a.catalogItem").click();
  await expect(page.locator(".metrics strong").first()).toHaveText("760 ₽");
  const chart = page.getByLabel("Вид динамики");
  for (const [name, target] of [
    ["Линии", "polyline"],
    ["Столбцы", "rect[width='16']"],
    ["Площадь", "polygon"],
    ["Таблица", "tbody"],
  ]) {
    await chart.selectOption(name);
    await expect(page.locator(".trend " + target).first()).toBeAttached();
  }
  await expect(page.locator(".trend tbody")).toContainText("760 ₽");
  await menu.click();
  await page.getByRole("navigation").getByText("Продажи").click();
  await expect(
    page.getByRole("heading", { name: "Продажи", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Фильтры/ }).click();
  await page.locator("dialog [name=from]").fill("2025-12-07");
  await page.locator("dialog [name=to]").fill("2025-12-05");
  await page.getByText("Применить").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await menu.click();
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page.getByText("Вход в систему")).toBeVisible();
});
