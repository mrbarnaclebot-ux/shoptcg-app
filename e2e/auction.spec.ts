import { conditionPhotos, checkAuctionAccessibility } from "./condition-photos";
import { expect, test, type Page } from "@playwright/test";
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
import {
  closeAuction,
  createEarlierBid,
  hasDb,
  simulateSharedNetwork,
} from "./db";
import { collector, verifyCollector, uniqueHandle } from "./auth";
import { saveSettings } from "./settings";
async function createAuction(page: Page) {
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
  const oldLink = await page.request.get("/" + storeSlug + "/item/" + id, {
    maxRedirects: 0,
  });
  expect(oldLink.status()).toBe(307);
  const sitemap = await page.request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).not.toContain("/item/" + id);
  expect(new URL(oldLink.headers().location, page.url()).pathname).toBe(
    new URL(page.url()).pathname,
  );
  return { storeSlug, itemPath: "/" + storeSlug + "/item/" + id };
}
test("a second copy stays available for sale or auction", async ({ page }) => {
  const { itemPath } = await createAuction(page);
  await page.goto("/dashboard/inventory");
  const qty = page.getByRole("group", { name: "Quantity, Mew ex" });
  await expect(qty.getByRole("button", { name: "One fewer" })).toBeDisabled();
  await qty.getByRole("button", { name: "One more" }).click();
  const row = page.getByRole("listitem").filter({ has: qty });
  await expect(row).toContainText("1 at auction");
  await expect(row).toContainText("1 for sale");
  const item = await page.request.get(itemPath, { maxRedirects: 0 });
  expect(item.status()).toBe(200);
  await row.getByRole("link", { name: "Auction", exact: true }).click();
  const itemSelect = page.getByRole("combobox", { name: "Item", exact: true });
  await expect(itemSelect).toHaveValue(itemPath.split("/").pop()!);
  await expect(page.getByText(/One copy will be reserved/)).toBeVisible();
});

test("a returning bidder reviews earlier bids before linking their username", async ({
  page,
  browser,
  request,
}) => {
  test.skip(!hasDb, "needs local bid fixtures");
  test.setTimeout(90000);
  await createAuction(page);
  const url = page.url(),
    api = url.replace("/account/auction/", "/api/auction/");
  const buyer = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  const prefix = uniqueHandle(),
    email = prefix + "@example.test";
  await verifyCollector(buyer, email);
  await createEarlierBid(url.split("/").pop()!, email);
  const history = async () => (await (await request.get(api)).json()).history;
  expect(await history()).toMatchObject([
    { seq: 1, alias: 1, displayName: null },
  ]);
  await buyer.goto(url);
  await buyer.getByRole("link", { name: "Complete profile to bid" }).click();
  await buyer.getByLabel("Display name").fill("Ella");
  await buyer.getByRole("button", { name: /Use my email prefix/ }).click();
  await expect(buyer.getByLabel("Public username")).toHaveValue(prefix);
  const confirm = buyer.getByRole("checkbox", { name: /earlier bid/ });
  await expect(confirm).not.toBeChecked();
  await confirm.check();
  const username = uniqueHandle();
  await buyer.getByLabel("Public username").fill(username);
  await expect(confirm).not.toBeChecked();
  await buyer
    .getByRole("button", { name: "Save and return to auction" })
    .click();
  await expect(confirm).toBeFocused();
  expect(await history()).toMatchObject([
    { seq: 1, alias: 1, displayName: null },
  ]);
  await confirm.check();
  if (process.env.ACCOUNT_SHOTS)
    await buyer.screenshot({
      path: ".data/profile-history.png",
      fullPage: true,
    });
  await buyer
    .getByRole("button", { name: "Save and return to auction" })
    .click();
  await expect(buyer).toHaveURL(url);
  const after = await history();
  expect(after).toMatchObject([
    { seq: 1, alias: null, displayName: "@" + username, amount: 1800000 },
  ]);
  expect(JSON.stringify(after)).not.toContain(prefix);
  await page.reload();
  await expect(page.getByRole("region", { name: "Recent bids" })).toContainText(
    "@" + username,
  );
  await buyer.close();
});
test("local currency, signed-in watch, confirmation and public bidder names", async ({
  request,
  page,
  browser,
}) => {
  test.setTimeout(process.env.AUCTION_LOAD ? 180000 : 90000);
  const { storeSlug, itemPath } = await createAuction(page);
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
    await card.getByText("View auction", { exact: true }).click();
    await expect(buyer).toHaveURL(page.url());
  }
  const filtered = "/" + storeSlug + "?view=auctions&q=Mew";
  await buyer.goto(filtered);
  const tile = buyer.locator('article a[href="' + auctionPath + '"]');
  for (const target of [tile.locator("img"), tile.locator(".lot-title")]) {
    await target.click();
    await expect(buyer).toHaveURL(page.url());
    await buyer
      .getByRole("link", { name: "Back to store", exact: true })
      .click();
    await expect(buyer).toHaveURL(filtered);
  }
  await tile.press("Enter");
  await expect(buyer).toHaveURL(page.url());
  {
    const room = page.url();
    await page.goto("/" + storeSlug);
    await page
      .getByRole("navigation", { name: "Browse store" })
      .getByRole("link", { name: "For sale" })
      .click();
    await expect(page).toHaveURL("/" + storeSlug + "?view=sale");
    await expect(page.locator(".lot-card")).toHaveCount(0);
    await page
      .getByRole("navigation", { name: "Browse store" })
      .getByRole("link", { name: /Auctions/ })
      .click();
    await page.getByText("View auction", { exact: true }).click();
    await expect(page).toHaveURL(room);
    await expect(page.getByText("Manage auction")).toBeVisible();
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
  await dialog.getByRole("button", { name: "Bottom right" }).click();
  await expect
    .poll(() =>
      dialog
        .getByRole("region", { name: /Back of Mew/ })
        .evaluate((e) => e.scrollLeft),
    )
    .toBeGreaterThan(0);
  await buyer.keyboard.press("Escape");
  await expect(
    buyer.getByRole("button", { name: /Enlarge Back/ }),
  ).toBeFocused();
  const mira = uniqueHandle("mira"),
    kai = uniqueHandle("kai");
  await verifyCollector(buyer, "bidder-" + Date.now() + "@example.test");
  await expect(
    buyer.getByRole("heading", { name: "Complete your profile" }),
  ).toBeVisible();
  // Leave setup unfinished, as an existing account without a profile would be.
  await buyer.goto(page.url());
  await buyer.getByRole("button", { name: /Watch auction/ }).click();
  await expect(buyer.getByText(/Saved to watchlist/)).toBeVisible();
  const bidInput = buyer.getByLabel("Your bid in LKR");
  await expect(bidInput).toHaveCount(0);
  await buyer.getByRole("link", { name: "Complete profile to bid" }).click();
  await buyer.getByLabel("Display name").fill("Mira Chen");
  await buyer.getByLabel("Public username").fill(mira);
  if (process.env.ACCOUNT_SHOTS)
    await buyer.screenshot({ path: ".data/mobile-setup.png", fullPage: true });
  await buyer
    .getByRole("button", { name: "Save and return to auction" })
    .click();
  await expect(buyer).toHaveURL(page.url());
  await expect(buyer.getByText(/Bidding publicly as/)).toContainText(
    "@" + mira,
  );
  if (process.env.ACCOUNT_SHOTS)
    await buyer.screenshot({ path: ".data/bid.png", fullPage: true });
  await bidInput.fill("");
  await checkAuctionAccessibility(buyer);
  await expect(bidInput).toHaveValue("");
  await bidInput.fill("18000");
  const bidderName = buyer.getByLabel("Public bidder name");
  await expect(bidderName).toHaveCount(0);
  await buyer.getByRole("button", { name: "Review bid" }).click();
  await expect(buyer.getByText("Confirm your bid")).toBeFocused();
  await expect(buyer.getByText(/Everyone viewing this auction/)).toContainText(
    "@" + mira,
  );
  await buyer.getByRole("button", { name: "Go back" }).click();
  await expect(bidInput).toBeFocused();
  await buyer.getByRole("button", { name: "Review bid" }).click();
  const roomUrl = page.url();
  const rival = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const rivalEmail = "rival-" + Date.now() + "@example.test";
  await collector(rival, rivalEmail, kai);
  await rival.goto(roomUrl);
  await expect(rival.getByText("Live updates", { exact: true })).toBeVisible();
  await expect(rival.getByText(/Bidding publicly as/)).toContainText("@" + kai);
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
  ).toContainText("@" + kai);
  await expect(buyer.getByText(/Bidding publicly as/)).toContainText(
    "@" + mira,
  );
  await expect(bidderName).toHaveCount(0);
  const publicResponse = await request.get(
    roomUrl.replace("/account/auction/", "/api/auction/"),
  );
  expect(publicResponse.ok()).toBe(true);
  const data = await publicResponse.json();
  expect(data).toMatchObject({
    signed: false,
    myBidderName: null,
    highBidderName: "@" + kai,
    history: [
      { displayName: "@" + kai, alias: null, mine: false },
      { displayName: "@" + mira, alias: null, mine: false },
    ],
  });
  expect(JSON.stringify(data)).not.toContain("@example.test");
  expect(JSON.stringify(data)).not.toContain("Mira Chen");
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
    await adminPage.getByLabel("Account menu").click();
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
    // The retail URL still leads to the room while the card is reserved.
    const pending = await request.get(itemPath, { maxRedirects: 0 });
    expect(pending.status()).toBe(307);
    expect(new URL(pending.headers().location, page.url()).pathname).toBe(
      auctionPath,
    );
    await buyer.getByRole("button", { name: "Accept offer" }).click();
    await buyer.getByRole("button", { name: "Confirm acceptance" }).click();
    await expect(buyer.getByText("You won", { exact: true })).toBeVisible();
    await expect(page.getByText(/Winner · bidder-/)).toBeVisible();
    await page.getByRole("button", { name: "Mark handed over" }).click();
    await page
      .getByRole("button", { name: "Confirm mark handed over" })
      .click();
    await expect(buyer.getByText(/Handed over/)).toBeVisible();
    const released = await request.get(itemPath, { maxRedirects: 0 });
    expect(released.status()).toBe(200);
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
  await device.getByRole("link", { name: "Purchases" }).click();
  await expect(device.getByText(/1 × Mew ex/)).toBeVisible();
  expect((await device.request.get(ticket)).status()).toBe(200);
  expect((await page.request.get(ticket)).status()).toBe(404);
  await device.getByLabel("Account menu").click();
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
