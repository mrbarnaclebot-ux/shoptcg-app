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
  await page.goto("/dashboard/auctions");
  await page.getByLabel("Find an item").fill("Mew ex");
  const item = page.getByRole("combobox", { name: "Item", exact: true });
  const id = await item
    .locator("option")
    .filter({ hasText: "Mew ex" })
    .first()
    .getAttribute("value");
  await item.selectOption(id!);
  await page.getByRole("combobox", { name: "Currency" }).selectOption("LKR");
  await page.getByLabel("Starting bid").fill("18000.123");
  await page.getByLabel("Minimum increase").fill("500");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Publish auction" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "decimal places" }),
  ).toContainText("decimal places");
  await expect(page.getByLabel("Starting bid")).toHaveValue("18000.123");
  await expect(item).toHaveValue(id!);
  await page.getByLabel("Starting bid").fill("18000");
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
});
