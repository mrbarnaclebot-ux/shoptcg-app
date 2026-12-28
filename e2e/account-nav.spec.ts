import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { admin } from "../playwright.config";
import { collector } from "./auth";
import { hasDb, verifiedVendor } from "./db";

test("a verified store owner can switch between collector, seller and admin tools", async ({
  page,
}) => {
  test.skip(!hasDb, "needs DATABASE_URL");
  const email = admin(6);
  const slug = "orbit-" + Date.now().toString(36);
  await collector(page, email);
  await verifiedVendor(email, slug);
  await page.reload();
  await page.getByLabel("Account menu").click();
  await expect(page.getByRole("link", { name: "Admin" })).toHaveAttribute(
    "href",
    "/admin",
  );
  await page.keyboard.press("Escape");
  const tools = page.getByRole("navigation", { name: "Selling" });
  const tabs = page.getByRole("navigation", { name: "Collector" });
  await expect(
    page
      .getByRole("navigation", { name: "Workspace" })
      .getByRole("link", { name: "Seller" }),
  ).toHaveAttribute("href", "/dashboard");
  await expect(tabs.getByRole("link", { name: "My bids" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  if (process.env.ACCOUNT_SHOTS)
    await page.screenshot({ path: ".data/account-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  if (process.env.ACCOUNT_SHOTS)
    await page.screenshot({ path: ".data/account-phone.png" });
  const scan = await new AxeBuilder({ page }).analyze();
  expect(
    scan.violations
      .filter((v) => v.impact === "critical" || v.impact === "serious")
      .map((v) => v.id),
  ).toEqual([]);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const name of ["Watchlist", "Purchases", "Settings"]) {
    const link = tabs.getByRole("link", { name });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "page");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
  await expect(tools.getByRole("link", { name: "Inventory" })).toHaveAttribute(
    "href",
    "/dashboard/inventory",
  );
  await expect(
    tools.getByRole("link", { name: /Orbit TCG.*Verified store/ }),
  ).toHaveAttribute("href", "/" + slug);
  await expect(
    tools.getByRole("link", { name: /Request vendor access/ }),
  ).toHaveCount(0);
  await tools.getByRole("link", { name: "Vendor access" }).click();
  await expect(page.getByText("Verified vendor")).toBeVisible();
  await expect(
    page.getByText("Your access includes store sales and auctions."),
  ).toBeVisible();
  await expect(
    tools.getByRole("link", { name: "Manage auctions" }),
  ).toBeVisible();
  await tools.getByRole("link", { name: /Orbit TCG/ }).click();
  await expect(page).toHaveURL("/" + slug);
  await expect(
    page.getByRole("main").getByText("Verified store", { exact: true }),
  ).toBeVisible();
});
