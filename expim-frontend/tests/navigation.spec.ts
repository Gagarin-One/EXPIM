import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.EXPIM_URL ?? "http://127.0.0.1:3000",
});
test("Переходы сохраняют меню и сессию, при задержке виден каркас", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Собственник" }).click();
  await expect(page.getByText("Операции · 6")).toBeVisible();
  const sidebar = await page.locator("#sections").elementHandle();
  const auth: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/v1/auth/")) auth.push(r.url());
  });
  const nav = page.getByRole("navigation");
  const gate = Promise.withResolvers<void>();
  await page.route("**/api/v1/reports/profit/**", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await nav.getByText("Продажи").click();
  await expect(page.getByText("Новая продажа")).toBeVisible();
  await nav.getByText("Финансы").click();
  const loading = page.locator(".skeleton-report");
  try {
    await expect(loading).toBeVisible();
    await expect(loading).toHaveCSS("opacity", "1");
    await expect(page.locator(".login")).toHaveCount(0);
    await expect(nav.getByText("Финансы")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.screenshot({ path: "/tmp/expim-loading.png" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(loading.locator("span").first()).toHaveCSS(
      "animation-name",
      "none",
    );
  } finally {
    gate.resolve();
  }
  await expect(page.getByText("Прибыли и убытки")).toBeVisible();
  await page.goBack();
  await expect(page.getByText("Новая продажа")).toBeVisible();
  await page.goForward();
  await expect(page.getByText("Прибыли и убытки")).toBeVisible();
  expect(
    await sidebar!.evaluate((el) => el === document.querySelector("#sections")),
  ).toBe(true);
  expect(auth).toEqual([]);
});

test("Каркас обзора сохраняет позиции показателей, динамики и диаграммы", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Собственник" }).click();
  await page.getByText("Операции · 6").waitFor();
  const positions = async () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      return [
        ".metrics",
        ".trend",
        ".gridView",
        ".graph",
        ".ring",
        ".ring > div",
      ]
        .map((s) => {
          const rect = document.querySelector(s)!.getBoundingClientRect();
          return [rect.x, rect.y, rect.width, rect.height];
        })
        .flat();
    });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const gate = Promise.withResolvers<void>();
    const url = "**/api/v1/reports/profit/**";
    await page.route(
      url,
      async (route) => {
        await gate.promise;
        await route.continue();
      },
      { times: 1 },
    );
    await page.goto("/");
    const skeleton = page.locator(".skeleton-report");
    const before = await (async () => {
      try {
        await expect(skeleton).toHaveCSS("opacity", "1");
        return await positions();
      } finally {
        gate.resolve();
      }
    })();
    await expect(skeleton).toHaveCount(0);
    const after = await positions();
    expect(
      Math.max(...after.map((n, i) => Math.abs(n - before[i]))),
    ).toBeLessThan(3);
  }
});
