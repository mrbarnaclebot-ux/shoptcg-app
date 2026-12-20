import { conditionPhotos, checkAuctionAccessibility } from "./condition-photos";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { OUTBOX } from "../playwright.config";
import {
  add,
  reviewList,
  confirmAndView,
  pay,
  reviewSale,
  sent,
  openVendor,
} from "./buyer";
import { collector } from "./auth";
import { saveSettings } from "./settings";
test("local currency, signed-in watch, confirmation and private bids", async ({
  page,
  browser,
}) => {
  await openVendor(page);
  await saveSettings(page, { mode: "Online store" });
  await page.goto("/dashboard/auctions");
  await page.getByLabel("Find an item").fill("Mew ex");
  await expect(
    page.getByRole("status").filter({ hasText: /matching items/ }),
  ).toBeVisible();
  const id = await page
    .locator("select[name=listingId] option")
    .filter({ hasText: "Mew ex" })
    .first()
    .getAttribute("value");
  await page
    .getByRole("combobox", { name: "Item", exact: true })
    .selectOption(id!);
  await page.getByRole("combobox", { name: "Currency" }).selectOption("LKR");
  await page.getByLabel("Starting bid").fill("18000");
  await page.getByLabel("Minimum increase").fill("500");
  await conditionPhotos(page, true);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Publish auction" }).click();
  await expect(page.getByText(/Use different photos/)).toBeVisible();
  await conditionPhotos(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Publish auction" }).click();
  await expect(page.getByText(/Auction published/)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your auctions" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Publish auction" }),
  ).toBeHidden();
  await page
    .getByRole("link", { name: /Mew ex/ })
    .first()
    .click();
  await expect(page.getByText("Manage auction")).toBeVisible();
  const buyerContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const buyer = await buyerContext.newPage();
  await buyer.goto(page.url());
  await expect(
    buyer.getByRole("link", { name: "Sign in to bid" }),
  ).toBeVisible();
  for (const width of [320, 768, 1440, 390]) {
    await buyer.setViewportSize({ width, height: 844 });
    expect(
      await buyer.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  const enlarge = buyer.getByRole("button", { name: /Enlarge Front/ });
  await enlarge.click();
  const dialog = buyer.getByRole("dialog");
  await dialog.getByRole("button", { name: "Back", exact: true }).click();
  await expect(dialog.getByRole("img", { name: /Back of Mew/ })).toBeVisible();
  await dialog.getByRole("button", { name: "Zoom photo" }).click();
  await expect(
    dialog.getByRole("button", { name: "Zoom photo" }),
  ).toHaveAttribute("aria-pressed", "true");
  await buyer.keyboard.press("Escape");
  await expect(
    buyer.getByRole("button", { name: /Enlarge Back/ }),
  ).toBeFocused();
  await collector(buyer, "bidder-" + Date.now() + "@example.test");
  await buyer.goto(page.url());
  await buyer.getByRole("button", { name: /Watch auction/ }).click();
  await expect(buyer.getByText(/Saved to watchlist/)).toBeVisible();
  const bidInput = buyer.getByLabel("Your bid in LKR");
  if (process.env.ACCOUNT_SHOTS)
    await buyer.screenshot({ path: ".data/bid.png", fullPage: true });
  await bidInput.fill("");
  await checkAuctionAccessibility(buyer);
  await expect(bidInput).toHaveValue("");
  await bidInput.fill("18000");
  await buyer.getByRole("button", { name: "Review bid" }).click();
  await expect(buyer.getByText("Confirm your bid")).toBeFocused();
  await buyer.getByRole("button", { name: "Go back" }).click();
  await expect(bidInput).toBeFocused();
  await buyer.getByRole("button", { name: "Review bid" }).click();
  await buyer.getByRole("button", { name: "Confirm LKR 18,000.00" }).click();
  await expect(
    buyer.getByRole("status").filter({ hasText: /You’re leading/ }),
  ).toBeVisible();
  await buyer.getByRole("link", { name: "My bids" }).click();
  await expect(buyer.getByText(/Leading/)).toBeVisible();
  await buyer.getByRole("link", { name: "Watchlist" }).click();
  await expect(buyer.getByRole("link", { name: /Mew ex/ })).toBeVisible();
  await page.goto("/account?tab=bids");
  await expect(page.getByRole("link", { name: /Mew ex/ })).toHaveCount(0);
  await buyerContext.close();
});
test("a signed-in order is private across sessions and follows the buyer", async ({
  page,
  browser,
}) => {
  const slug = await openVendor(page),
    buyer = await browser.newPage();
  const email = "order-" + Date.now() + "@example.test";
  await collector(buyer, email);
  await buyer.goto("/" + slug);
  await add(buyer, "Mew ex");
  await reviewList(buyer);
  await expect(buyer.getByLabel("Email for your receipt")).toHaveValue(email);
  await buyer.getByLabel("Your name").fill("Lee");
  await buyer.getByRole("button", { name: "Send to seller" }).click();
  await sent(buyer);
  const ticket = buyer.url();
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Review sale" }).first().click();
  await pay(page, "Cash");
  await confirmAndView(page);
  const device = await browser.newPage();
  await collector(device, email);
  await device.getByRole("link", { name: "Orders" }).click();
  await expect(device.getByText(/1 × Mew ex/)).toBeVisible();
  expect((await device.request.get(ticket)).status()).toBe(200);
  expect((await page.request.get(ticket)).status()).toBe(404);
  await device.getByRole("button", { name: "Sign out" }).click();
  await expect(device).toHaveURL(/\/$/);
  expect((await device.request.get(ticket)).status()).toBe(404);
});
test("a completed guest receipt needs a fresh one-time proof and loses guest access", async ({
  page,
  browser,
}) => {
  const slug = await openVendor(page),
    email = "oldorder-" + Date.now() + "@example.test";
  const guest = await reviewSale(page, browser, slug, ["Mew ex"], { email });
  const ticket = guest.url();
  await pay(page, "Cash");
  await confirmAndView(page);
  const receipt = (await page.getByTestId("receipt-no").innerText()).trim();
  const account = await browser.newPage();
  await collector(account, email);
  await account.goto("/account?tab=orders");
  await expect(account.getByText("No orders yet.")).toBeVisible();
  await account.getByText("Link a past order").click();
  await account.getByLabel(/Store link name/).fill(slug);
  await account.getByLabel("Receipt number").fill(receipt);
  await account.getByRole("button", { name: "Send linking code" }).click();
  let code = "";
  await expect
    .poll(
      async () =>
        (code =
          (await readFile(OUTBOX, "utf8"))
            .split("\n")
            .find((l) => l.startsWith(email + " order-code:"))
            ?.split("order-code:")[1]
            ?.trim() ?? ""),
    )
    .toBeTruthy();
  for (const expected of [
    "Order linked.",
    "Invalid, already used or expired code.",
  ]) {
    await account.getByLabel("Linking code", { exact: true }).fill(code);
    await account.getByRole("button", { name: "Link order" }).click();
    await expect(account.getByText(expected)).toBeVisible();
  }
  await expect(account.getByText(/1 × Mew ex/)).toBeVisible();
  expect((await guest.request.get(ticket)).status()).toBe(404);
});
