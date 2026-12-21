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
import { admin } from "../playwright.config";
import { closeAuction, hasDb, simulateSharedNetwork } from "./db";
import { collector } from "./auth";
import { saveSettings } from "./settings";
test("local currency, signed-in watch, confirmation and public bidder names", async ({
  request,
  page,
  browser,
}) => {
  test.setTimeout(process.env.AUCTION_LOAD ? 180000 : 90000);
  const storeSlug = await openVendor(page);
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
  const auctionPath = new URL(page.url()).pathname;
  for (const path of ["/#auctions", "/" + storeSlug]) {
    await buyer.goto(path);
    const card = buyer.locator('article a[href="' + auctionPath + '"]');
    await expect(card).toContainText("View auction");
    await expect(card).toContainText("LKR 18,000.00");
    await expect(card).toContainText("Ends in");
    for (const width of [320, 390, 768, 1366]) {
      await buyer.setViewportSize({ width, height: 844 });
      expect(
        await card.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
    }
    await buyer.setViewportSize({ width: 390, height: 844 });
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveCSS("display", "grid");
    await expect(card.locator("img")).toHaveCSS("object-fit", "contain");
    await expect
      .poll(() =>
        card
          .locator("img")
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);
    await card.click();
    await expect(buyer).toHaveURL(page.url());
  }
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
  await expect(enlarge.locator("img")).toHaveCSS("object-fit", "contain");
  expect((await enlarge.boundingBox())?.height).toBeGreaterThan(220);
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
  const bidderName = buyer.getByLabel("Public bidder name");
  await expect(bidderName).toHaveValue("");
  await bidderName.fill("Mira");
  await buyer.getByRole("button", { name: "Review bid" }).click();
  await expect(buyer.getByText("Confirm your bid")).toBeFocused();
  await expect(buyer.getByText(/Everyone viewing this auction/)).toContainText(
    "Mira",
  );
  await buyer.getByRole("button", { name: "Go back" }).click();
  await expect(bidInput).toBeFocused();
  await buyer.getByRole("button", { name: "Review bid" }).click();
  const roomUrl = page.url();
  const rival = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const rivalEmail = "rival-" + Date.now() + "@example.test";
  await collector(rival, rivalEmail);
  await rival.goto(roomUrl);
  await expect(rival.getByText("Live updates", { exact: true })).toBeVisible();
  await rival.getByLabel("Public bidder name").fill("Kai");
  await rival.getByRole("button", { name: "Review bid" }).click();
  const verify = process.env.AUCTION_LOAD
    ? await (await import("./auction-load")).subscribeViewers(roomUrl)
    : null;
  await buyer.getByRole("button", { name: "Confirm LKR 18,000.00" }).click();
  await verify?.();
  await expect(
    rival.getByRole("button", { name: "Confirm LKR 18,000.00" }),
  ).toBeDisabled();
  await expect(rival.getByText(/The minimum changed/)).toBeVisible();
  if (process.env.ACCOUNT_SHOTS)
    await rival.screenshot({ path: ".data/live-conflict.png" });
  await expect(
    buyer.getByRole("status").filter({ hasText: /You’re leading/ }),
  ).toBeVisible();
  await buyer.getByRole("link", { name: "My bids" }).click();
  await expect(buyer.getByText("Leading", { exact: true })).toBeVisible();
  await buyer.getByRole("link", { name: "Watchlist" }).click();
  await expect(buyer.getByRole("link", { name: /Mew ex/ })).toBeVisible();
  await page.goto("/account?tab=bids");
  await expect(page.getByRole("link", { name: /Mew ex/ })).toHaveCount(0);
  await buyer.goto(roomUrl);
  await page.goto("/dashboard/auctions");
  await rival.getByRole("button", { name: "Review LKR 18,500.00" }).click();
  await rival.getByRole("button", { name: "Confirm LKR 18,500.00" }).click();
  await expect(
    buyer.getByText("You’ve been outbid", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/2 bids/)).toBeVisible();
  await expect(
    page
      .locator("section")
      .filter({ hasText: "2 bids" })
      .getByText(/Leading bidder/),
  ).toContainText("Kai");
  await expect(buyer.getByText(/Bidding publicly as/)).toContainText("Mira");
  await expect(bidderName).toHaveCount(0);
  const publicResponse = await request.get(
    roomUrl.replace("/account/auction/", "/api/auction/"),
  );
  expect(publicResponse.ok()).toBe(true);
  const data = await publicResponse.json();
  expect(data).toMatchObject({
    signed: false,
    myBidderName: null,
    highBidderName: "Kai",
    history: [
      { displayName: "Kai", alias: null, mine: false },
      { displayName: "Mira", alias: null, mine: false },
    ],
  });
  expect(JSON.stringify(data)).not.toContain("@");
  if (process.env.ACCOUNT_SHOTS) {
    await page.screenshot({ path: ".data/live-vendor.png" });
    await buyer.screenshot({ path: ".data/live-buyer.png", fullPage: true });
  }
  await expect(
    buyer.getByRole("region", { name: "Recent bids" }),
  ).toContainText("You");
  await buyerContext.setOffline(true);
  await buyer.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(buyer.getByText(/Reconnecting/)).toBeVisible();
  await buyerContext.setOffline(false);
  await expect(buyer.getByText(/Reconnecting/)).toHaveCount(0);
  if (hasDb) {
    const lotId = roomUrl.split("/").pop()!;
    await simulateSharedNetwork(lotId);
    const adminPage = await browser.newPage();
    await collector(adminPage, admin(3));
    await adminPage.getByRole("link", { name: "Admin", exact: true }).click();
    await adminPage
      .locator("summary")
      .filter({ hasText: "Bid reviews" })
      .click();
    const review = adminPage
      .locator("details")
      .filter({ has: adminPage.locator("summary", { hasText: rivalEmail }) })
      .last();
    await review.locator("summary").first().click();
    await expect(review).toContainText("Shared network");
    await review.getByLabel("Review reason").fill("Test only");
    await review
      .getByRole("button", { name: "Pause bidding for 7 days" })
      .click();
    await expect(
      review.getByRole("button", { name: "Restore bidding" }),
    ).toBeVisible();
    await review.getByLabel("Review reason").fill("Shared venue Wi-Fi");
    await review.getByRole("button", { name: "Restore bidding" }).click();
    await expect(
      review.getByRole("button", { name: "Pause bidding for 7 days" }),
    ).toBeVisible();
    await adminPage.close();
    await closeAuction(lotId);
    await page
      .getByRole("button", { name: "Offer to runner-up" })
      .click({ timeout: 18000 });
    await expect(page.getByText(/Offer LKR 18,000.00/)).toBeVisible();
    await page.getByLabel("Reason for releasing").fill("Did not collect");
    await page
      .getByRole("button", { name: "Confirm offer to runner-up" })
      .click();
    await expect(
      buyer.getByRole("button", { name: "Accept offer" }),
    ).toBeVisible();
    await buyer.getByRole("button", { name: "Accept offer" }).click();
    await buyer.getByRole("button", { name: "Confirm acceptance" }).click();
    await expect(buyer.getByText("You won", { exact: true })).toBeVisible();
    await expect(page.getByText(/Winner · bidder-/)).toBeVisible();
    await page.getByRole("button", { name: "Mark handed over" }).click();
    await page
      .getByRole("button", { name: "Confirm mark handed over" })
      .click();
    await expect(buyer.getByText(/Handed over/)).toBeVisible();
  }
  await rival.close();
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
