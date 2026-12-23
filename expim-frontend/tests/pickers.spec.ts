import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.EXPIM_URL ?? "http://127.0.0.1:3000",
});
test("Точный SKU по ID карточки в каталоге, документах и на складе", async ({
  page,
}) => {
  test.setTimeout(80000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/products");
  await page.getByRole("button", { name: "Собственник" }).click();
  for (const path of ["products", "sales", "receipts", "inventory"]) {
    if (path !== "products") {
      await page.goto("/" + path);
      await page.getByRole("button", { name: /^Фильтры/ }).click();
    }
    await page.getByRole("button", { name: "SKU", exact: true }).click();
    await page.getByLabel("Поиск · SKU").fill("Ozon-B");
    const option = page.locator("[data-option]").filter({ hasText: "Товар Б" });
    await expect(option).toContainText("Ozon-B");
    await option.click();
    if (["sales", "receipts"].includes(path))
      await page.getByText("Готово · 1").click();
    if (path !== "products") await page.getByText("Применить").click();
    await expect(page).toHaveURL(/Sku=B/);
    await page.reload();
    if (path === "inventory") {
      await expect(page.locator(".metrics strong").last()).toHaveText(
        "1 800 ₽",
      );
      await expect(page.locator("tbody")).toContainText("Товар Б");
    } else {
      const items = page.locator(
        path === "products" ? ".catalogItem" : "tbody",
      );
      await expect(items.first()).toContainText("Товар Б");
      await expect(items.filter({ hasText: "Товар А" })).toHaveCount(0);
    }
  }
});
