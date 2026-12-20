import { conditionPhotos, checkAuctionAccessibility } from "./condition-photos";
import { expect, test } from "@playwright/test";
import { admit, choosePassword } from "./auth";
import { openVendor } from "./buyer";
import { saveSettings } from "./settings";

test("account password setup returns to settings", async ({ page }) => {
  await admit(page, "settings-" + Date.now() + "@example.test");
  await page.goto("/dashboard/settings/account");
  await expect(page).toHaveURL(/\/account\?tab=settings/);
  await page.getByRole("link", { name: "Set password" }).click();
  await choosePassword(page, "Save password");
  await expect(page).toHaveURL(/\/account\?tab=settings/);
  await expect(
    page.getByRole("region", { name: "Change password" }),
  ).toBeVisible();
});

test("auction cancellation requires confirmation and can be abandoned", async ({
  page,
}) => {
  await openVendor(page);
  await saveSettings(page, { mode: "Online store" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/inventory");
  const inventory = page.getByRole("link", { name: /^Auction Mew ex/ }).first();
  await expect(inventory).toBeVisible();
  const href = await inventory.getAttribute("href");
  const id = new URL(href!, page.url()).searchParams.get("item");
  if (process.env.ACCOUNT_SHOTS)
    await page.screenshot({ path: ".data/inventory.png" });
  await inventory.click();
  const item = page.getByRole("combobox", { name: "Item", exact: true });
  await expect(item).toHaveValue(id!);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "6 hours" }).click();
  await expect(page.getByLabel("Duration in minutes")).toHaveValue("360");
  await page.getByRole("combobox", { name: "Currency" }).selectOption("LKR");
  await page.getByLabel("Starting bid").fill("18000.123");
  await page.getByLabel("Minimum increase").fill("500");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByLabel("Starting bid").fill("1");
  await page.getByRole("button", { name: "Restore draft" }).click();
  await expect(page.getByLabel("Starting bid")).toHaveValue("18000.123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Publish auction" }).click();
  await expect(page.getByLabel("Front photo", { exact: true })).toBeFocused();
  await conditionPhotos(page);
  await checkAuctionAccessibility(page);
  if (process.env.ACCOUNT_SHOTS)
    await page.screenshot({ path: ".data/publish.png", fullPage: true });
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Publish auction" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "decimal places" }),
  ).toContainText("decimal places");
  await expect(page.getByLabel("Starting bid")).toHaveValue("18000.123");
  await expect(item).toHaveValue(id!);
  await page.getByLabel("Starting bid").fill("18000");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Publish auction" }).click();
  await page.getByRole("button", { name: "Cancel auction" }).click();
  await expect(
    page.getByRole("heading", { name: "Confirm cancel auction" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(
    page.getByRole("button", { name: "Cancel auction" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Cancel auction" }).click();
  await page.getByRole("button", { name: "Confirm cancel auction" }).click();
  await expect(page.getByText(/cancelled/)).toBeVisible();
  await page.goto("/dashboard/inventory");
  await expect(page.locator('a[href="' + href + '"]')).toBeVisible();
});
