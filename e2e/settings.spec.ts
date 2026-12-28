import { expect, test } from "@playwright/test";
import { admin } from "../playwright.config";
import { newVendor, signIn } from "./auth";
import { openVendor } from "./buyer";
import { hasDb } from "./db";
import { saveSettings } from "./settings";

test("each settings page saves on its own, and the store can be renamed", async ({
  page,
}) => {
  await newVendor(page);
  await saveSettings(page, { table: "B14", nfc: true });
  // Saving pricing must not wipe what the table page saved.
  await saveSettings(page, { rule: "5", currency: ["AUD", "1.52"] });
  await page.goto("/dashboard/settings/table");
  await expect(page.getByLabel("Table number")).toHaveValue("B14");
  await expect(page.getByLabel("I have an NFC tag on my table")).toBeChecked();

  await page.getByRole("link", { name: "Store profile" }).click();
  const nameTile = page.getByRole("region", { name: "Name" });
  await page.getByLabel("Store name").fill("Renamed Cards");
  await nameTile.getByRole("button", { name: "Save", exact: true }).click();
  await expect(nameTile.getByText("Saved.", { exact: true })).toBeVisible();
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { level: 1, name: "Renamed Cards" }),
  ).toBeVisible();

  await page.goto("/dashboard/settings/store");
  await page.getByLabel("Store name").fill(" ");
  await nameTile.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.locator("main").getByText("Enter a store name"),
  ).toBeVisible();
});

test("the price rule is a side and a size, so a phone needs no minus key", async ({
  page,
}) => {
  await newVendor(page);
  await page.goto("/dashboard/settings/pricing");
  await page.getByText("Under market", { exact: true }).click();
  const under = page.getByLabel("Percent under market");
  await expect(under).toHaveAttribute("inputmode", "numeric");
  await under.fill("10");
  // The worked example follows as you type: $48.10 less 10%.
  await expect(page.getByText("$43.29").first()).toBeVisible();
  await page.getByText("Over market", { exact: true }).click();
  await page.getByLabel("Percent over market").fill("25");
  await expect(page.getByText("$60.13").first()).toBeVisible();
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Over market" })).toBeChecked();
  await expect(page.getByLabel("Percent over market")).toHaveValue("25");

  await page.getByLabel("Percent over market").fill("600");
  await save.click();
  await expect(
    page.locator("main").getByText("Up to 500% over market"),
  ).toBeVisible();
});

test("a new store link takes over, and the old one still lands", async ({
  page,
}) => {
  const id = await newVendor(page);
  await page.goto("/dashboard/settings/store");
  const linkTile = page.getByRole("region", { name: "Link" });
  await page.getByLabel("Store link").fill(`moved-${id}`);
  await linkTile.getByRole("button", { name: "Save", exact: true }).click();
  await expect(linkTile.getByText("Saved.", { exact: true })).toBeVisible();

  await page.goto(`/e2e-${id}/cart?from=sign`);
  await expect(page).toHaveURL(new RegExp(`/moved-${id}/cart\\?from=sign$`));

  // A reserved word is refused before it reaches the server.
  await page.goto("/dashboard/settings/store");
  await page.getByLabel("Store link").fill("login");
  await expect(linkTile.getByText("That address is reserved")).toBeVisible();
});

test("on a phone, More is a menu and its pages lead back to it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await newVendor(page);
  await page.goto("/dashboard/settings");
  const menu = page.getByRole("navigation", { name: "Settings" });
  await menu.getByRole("link", { name: /^Account settings/ }).click();
  // Both workspaces have an account menu. Wait for the collector header.
  await expect(page).toHaveURL(/\/account\?tab=settings$/);
  await expect(
    page.getByRole("heading", { name: "Account settings" }),
  ).toBeVisible();
  const header = page.getByRole("banner");
  await header.getByLabel("Account menu").click();
  await expect(header.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.goBack();
  await menu.getByRole("link", { name: /^How you sell/ }).click();
  await expect(page.getByLabel("Table number")).toBeVisible();
  await expect(menu.getByRole("link", { name: "Pricing" })).toBeHidden();
  await expect(
    page.getByRole("link", { name: "Print table sign" }),
  ).toBeVisible();
  await menu.getByRole("link", { name: "More" }).click();
  await expect(page).toHaveURL(/\/dashboard\/settings$/);
  await expect(menu.getByRole("link", { name: "Pricing" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Admin" })).toHaveCount(0);
});

test("an admin with no store reaches Admin, stops a store and allows it again", async ({
  page,
  browser,
}) => {
  test.skip(!hasDb, "needs DATABASE_URL");
  const vendor = await browser.newPage();
  const slug = await openVendor(vendor);
  const buyer = await browser.newPage();
  const closed = buyer.getByText(/isn.t vending right now/);
  await buyer.goto(`/${slug}`);
  await expect(closed).toHaveCount(0);

  await signIn(page, admin(4));
  await page.goto("/dashboard/settings");
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("navigation", { name: "Dashboard" })).toHaveCount(
    0,
  );
  await page.getByLabel("Account menu").click();
  await page.getByRole("link", { name: "Admin" }).click();
  const row = page.getByRole("listitem").filter({ hasText: `/${slug}.` });
  await expect(row).toContainText("Open.");
  await row.getByRole("button", { name: "Stop store" }).click();
  await row.getByRole("button", { name: "Stop store" }).click();
  await expect(row).toContainText("Stopped by admin");

  await buyer.reload();
  await expect(closed).toBeVisible();
  await vendor.reload();
  await expect(
    vendor.getByRole("heading", { name: "Stopped by an admin" }),
  ).toBeVisible();
  await expect(vendor.getByRole("button", { name: "Open store" })).toHaveCount(
    0,
  );

  await row.getByRole("button", { name: "Allow store" }).click();
  await expect(row).toContainText("Open.");
  await buyer.reload();
  await expect(closed).toHaveCount(0);
});
