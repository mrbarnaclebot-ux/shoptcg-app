import { expect, test } from "@playwright/test";
import { confirmAndView, openVendor, pay } from "./buyer";

test("a vendor sells to a buyer at the table without an email", async ({
  page,
}) => {
  await openVendor(page);
  await page.goto("/dashboard/inventory");
  const sell = page.getByRole("button", { name: "Sell Charizard ex" });
  const qty = page.getByRole("group", { name: "Quantity, Charizard ex" });
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(sell).toBeVisible();
    const [a, b] = await Promise.all([sell.boundingBox(), qty.boundingBox()]);
    expect(Math.abs(a!.y - b!.y), String(width)).toBeLessThan(2);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 390) {
      const toggle = page.getByText("Filters", { exact: true });
      const hidden = page.getByRole("link", { name: "Hidden", exact: true });
      await expect(hidden).toBeHidden();
      await toggle.click();
      await expect(hidden).toBeVisible();
      await toggle.click();
    }
    if (process.env.ACCOUNT_SHOTS)
      await page.screenshot({ path: ".data/sell-" + width + ".png" });
  }
  const bar = page.getByRole("link", { name: /^Table sale/ });
  await page.getByRole("button", { name: "Sell Charizard ex" }).click();
  await expect(bar).toContainText("1 item,");
  await page.getByRole("button", { name: "Sell Mew ex" }).click();
  await expect(bar).toContainText("2 items");

  await bar.click();
  await expect(
    page.getByRole("heading", { name: "Sale for Walk-up" }),
  ).toBeVisible();
  await pay(page, "Cash");
  await confirmAndView(page);
  await expect(page.getByTestId("receipt-no")).toHaveText("R-0001");
  await expect(
    page.getByText("Sold at the table. No receipt was emailed."),
  ).toBeVisible();

  // Stock dropped and the bar is gone.
  await page.goto("/dashboard/inventory");
  await expect(bar).toHaveCount(0);
  await expect(
    page
      .getByRole("group", { name: "Quantity, Charizard ex" })
      .getByRole("status"),
  ).toHaveText("2");
});
