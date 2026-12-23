import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.EXPIM_URL ?? "http://127.0.0.1:3000",
});
test("Секторы, легенда и статьи открывают проводки текущего отчёта", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto("/");
  await page.getByRole("button", { name: "Собственник" }).click();
  const ring = page.locator(".liveRing");
  const commission = page.locator(".costLink").filter({ hasText: "Комиссия" });
  await commission.hover();
  await expect(ring.locator("circle[data-active=true]")).toHaveAttribute(
    "data-name",
    "Комиссия",
  );
  await expect(ring).toContainText("10 %");
  await page.screenshot({ path: "/tmp/expim-highlight.png" });
  const rect = (await ring.boundingBox())!;
  await page.mouse.click(
    rect.x + rect.width * 0.82,
    rect.y + rect.height * 0.22,
  );
  await expect(
    page.getByRole("dialog", { name: "Себестоимость" }),
  ).toContainText("4 000 ₽");
  await expect(page.locator(".sliceRow")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await page
    .locator(".ringLegend")
    .getByRole("button", { name: /Реклама/ })
    .click();
  await expect(page.locator(".sliceSummary")).toContainText("330 ₽");
  await page.locator(".sliceRow").first().click();
  await expect(
    page.getByRole("dialog", { name: "Детали операции" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Товар А", exact: true }).click();
  await page.locator(".marketSwitch").getByText("WB", { exact: true }).click();
  await expect(page.locator(".metrics strong").first()).toHaveText("200 ₽");
  await page.screenshot({ path: "/tmp/expim-product-switch.png" });
  await commission.click();
  await expect(page.locator(".sliceRow")).toHaveCount(1);
  await expect(page.locator(".sliceRow")).toContainText("WB · SKU A");
  await expect(page.locator(".sliceSummary")).toContainText("150 ₽");
  await page.keyboard.press("Escape");
  for (const mode of ["Каскад", "Столбцы"]) {
    await page.getByLabel("Вид формирования прибыли").selectOption(mode);
    await page
      .locator(".graph")
      .getByRole("button", { name: "Логистика", exact: true })
      .click();
    await expect(page.locator(".sliceSummary")).toContainText("50 ₽");
    await expect(page.locator(".sliceRow")).toHaveCount(1);
    await page.keyboard.press("Escape");
  }
});
test("Мобильное меню не смещает страницу", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/finance");
  await page.getByRole("button", { name: "Собственник" }).click();
  await page.locator(".pnl").waitFor();
  const menu = page.locator(".mobile");
  const header = page.locator("header");
  const before = await header.boundingBox();
  await menu.click();
  await expect(
    page.getByRole("dialog", { name: "Разделы EXPIM" }),
  ).toBeVisible();
  await expect(page.locator(".content")).toHaveAttribute("inert", "");
  await page
    .locator("aside")
    .evaluate((el) =>
      Promise.all(el.getAnimations().map((anim) => anim.finished)),
    );
  expect(await header.boundingBox()).toEqual(before);
  await page.screenshot({ path: "/tmp/expim-drawer.png" });
  await page.mouse.click(378, 234);
  await expect(menu).toBeFocused();
  await menu.click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
});

test("Дневной график и таблица ограничивают проводки одной датой", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Финансист" }).click();
  await page.getByRole("button", { name: "Прибыль за 06.12.2025" }).click();
  await expect(page.locator(".sliceSummary")).toContainText("200 ₽");
  await expect(page.locator(".sliceRow")).toHaveCount(5);
  await expect(page.locator(".sliceRow").first()).toContainText(
    "06.12.2025 · WB",
  );
  await page.keyboard.press("Escape");
  await page.getByLabel("Вид динамики").selectOption("Таблица");
  await page
    .locator(".trend tbody tr")
    .filter({ hasText: "05.12.2025" })
    .getByRole("button")
    .first()
    .click();
  await expect(page.locator(".sliceRow")).toHaveCount(1);
  await expect(page.locator(".sliceSummary")).toContainText("3 000 ₽");
});
test("Итоги периода возвращаются после ухода курсора с даты", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Собственник" }).click();
  const legend = page.locator(".trend .legend");
  await expect(legend).toContainText("За период");
  await expect(legend).toContainText("Выручка 6 900 ₽");
  await page.getByRole("button", { name: "Прибыль за 06.12.2025" }).hover();
  await expect(legend).toContainText("06.12.2025");
  await expect(legend).toContainText("Прибыль 200 ₽");
  await page.locator(".trend h2").hover();
  await expect(legend).toContainText("Прибыль 1 610 ₽");
  await legend.getByText(/Прибыль/).click();
  await expect(page.locator(".sliceSummary")).toContainText("1 610 ₽");
});
