import { expireTransfers } from "./db";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  add,
  confirmAndView,
  fillForm,
  newBuyer,
  openVendor,
  reviewList,
  sent,
  buyerEmail,
} from "./buyer";
import { collector, verifyCollector, uniqueHandle } from "./auth";
import { saveSettings } from "./settings";

test("online orders stay reserved until paid or released and appear in order history", async ({
  page,
  browser,
}) => {
  const slug = await openVendor(page);
  await saveSettings(page, { mode: "Online store" });
  const buyer = await newBuyer(browser, slug);
  test.setTimeout(60000);
  await buyer.setViewportSize({ width: 390, height: 844 });
  await add(buyer, "Mew ex");
  await add(buyer, "Umbreon VMAX");
  await reviewList(buyer);
  await expect(buyer.getByLabel("Your name")).toHaveCount(0);
  if (process.env.ACCOUNT_SHOTS)
    await buyer.screenshot({ path: ".data/cart-guest.png", fullPage: true });
  await buyer.getByRole("link", { name: "Sign in to order" }).click();
  const email = buyerEmail();
  await verifyCollector(buyer, email, true);
  const cart = "/" + slug + "/cart";
  await expect(
    buyer.getByRole("button", { name: "Save and return to cart" }),
  ).toBeVisible();
  await buyer.goto(cart);
  await buyer.getByRole("link", { name: "Complete profile to order" }).click();
  await buyer.getByLabel("Display name").fill("Maya");
  await buyer.getByLabel("Public username").fill(uniqueHandle());
  await buyer.getByRole("button", { name: "Save and return to cart" }).click();
  await expect(buyer.getByLabel("Email for your receipt")).toHaveValue(email);
  await expect(
    buyer.getByRole("listitem").getByText("Umbreon VMAX", { exact: true }),
  ).toBeVisible();
  await fillForm(buyer);
  if (process.env.ACCOUNT_SHOTS)
    await buyer.screenshot({ path: ".data/cart-ready.png", fullPage: true });
  await buyer.getByRole("button", { name: "Send to seller" }).click();
  await sent(buyer);
  const code = (await buyer.getByTestId("request-code").textContent())!;
  await expect(buyer.getByTestId("hold-clock")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await expect(
    page.getByRole("button", { name: "Accept order" }),
  ).toBeVisible();
  if (process.env.ACCOUNT_SHOTS)
    await page.screenshot({ path: ".data/orders-new.png", fullPage: true });
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const scan = await new AxeBuilder({ page }).analyze();
  expect(
    scan.violations
      .filter((v) => v.impact === "critical" || v.impact === "serious")
      .map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  await page.getByRole("button", { name: "Accept order" }).click();
  // The button changes to "Saving…" before the server commits. Wait for
  // the actual order state, then verify the buyer receives the live update.
  const ticket = page.getByRole("listitem").filter({ hasText: code });
  await expect(
    ticket.getByText("Awaiting payment", { exact: true }),
  ).toBeVisible();
  await expect(buyer.getByText(/The store accepted your order/)).toBeVisible();
  await page.getByRole("link", { name: "Awaiting payment" }).click();
  const unclaim = page.getByRole("button", { name: "Mark unclaimed" });
  await unclaim.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Mew ex");
  await expect(dialog).toContainText("Umbreon VMAX");
  await dialog.getByRole("button", { name: "Keep order" }).click();
  await expect(unclaim).toBeFocused();
  await unclaim.click();
  await dialog.getByRole("button", { name: "Release all items" }).click();
  const recent = page.getByRole("region", { name: "Recent orders" });
  await expect(recent).toContainText("unclaimed");
  await recent.getByRole("searchbox").fill(code);
  await recent.getByRole("button", { name: "Search orders" }).click();
  await expect(recent).toContainText(code);
  await recent.getByRole("link").filter({ hasText: code }).click();
  await expect(page.getByText(/1 × Mew ex/)).toBeVisible();
  await buyer.reload();
  await expect(
    buyer.getByRole("heading", { name: "Order unclaimed" }),
  ).toBeVisible();
  const another = await newBuyer(browser, slug);
  await add(another, "Mew ex");
});
test("online checkout rechecks the account after sign-out", async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  const slug = await openVendor(page);
  await saveSettings(page, { mode: "Online store" });
  const buyer = await newBuyer(browser, slug);
  await collector(buyer, buyerEmail());
  await buyer.goto("/" + slug);
  await add(buyer, "Mew ex");
  await reviewList(buyer);
  await fillForm(buyer);
  const account = await buyer.context().newPage();
  await account.goto("/account");
  await account.getByLabel("Account menu").click();
  await account.getByRole("button", { name: "Sign out" }).click();
  await expect(account.getByRole("button", { name: "Sign out" })).toHaveCount(
    0,
  );
  await buyer.getByRole("button", { name: "Send to seller" }).click();
  await expect(
    buyer.getByRole("link", { name: "Sign in to order" }),
  ).toBeVisible();
  await expect(
    buyer.getByRole("listitem").getByText("Mew ex", { exact: true }),
  ).toBeVisible();
});
const BANK = "Commercial Bank, Nugegoda\nE2E Cards\n8001234567";

test("an online buyer picks delivery and bank transfer, then sees where to pay", async ({
  page,
  browser,
}) => {
  const slug = await openVendor(page);
  await saveSettings(page, { mode: "Online store" });
  const online = page.getByRole("group", { name: "Online orders" });
  for (const opt of [
    "Delivery",
    "Pickup",
    "Cash on delivery or at pickup",
    "Bank transfer",
  ])
    await online.getByLabel(new RegExp(`^${opt}`)).check();
  // Transfer without an account to pay into is refused.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#bank-error")).toHaveText(/Add the account/);
  await page.getByLabel("Bank details").fill(BANK);
  await page
    .getByLabel("Note for buyers (optional)")
    .fill("PickMe Flash in Colombo, fee on arrival.");
  // A local number has no country code, so wa.me can't use it.
  await page.getByLabel("WhatsApp number (optional)").fill("077 123 4567");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#whatsapp-error")).toHaveText(/country code/);
  await page.getByLabel("WhatsApp number (optional)").fill("+94 77 123 4567");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  const buyer = await newBuyer(browser, slug);
  await collector(buyer, buyerEmail());
  await buyer.goto("/" + slug);
  await add(buyer, "Mew ex");
  await reviewList(buyer);
  await expect(buyer.getByText("PickMe Flash in Colombo")).toBeVisible();
  await fillForm(buyer);
  await buyer.getByRole("button", { name: "Send to seller" }).click();
  await expect(buyer.getByText("Choose delivery or pickup.")).toBeVisible();
  await expect(buyer.getByText("Choose how you'll pay.")).toBeVisible();
  await buyer.getByText("Delivery", { exact: true }).click();
  await buyer.getByText("Bank transfer", { exact: true }).click();
  await expect(buyer.getByText(/Pay within 24 hours/)).toBeVisible();
  await buyer.getByRole("button", { name: "Send to seller" }).click();
  await expect(buyer.locator("#phone-error")).toBeVisible();
  await expect(buyer.locator("#address-error")).toBeVisible();
  await buyer.getByLabel("Delivery address").fill("12 Galle Rd, Colombo 3");
  await buyer.getByLabel("Phone").fill("077 123 4567");
  await buyer.getByRole("button", { name: "Send to seller" }).click();
  await sent(buyer);
  const code = (await buyer.getByTestId("request-code").textContent())!;
  await expect(buyer.getByText("24-hour payment deadline")).toBeVisible();
  await expect(buyer.getByTestId("hold-clock")).toBeVisible();
  await expect(buyer.getByText("Delivery · Bank transfer")).toBeVisible();
  await expect(buyer.getByTestId("bank-details")).toHaveText(BANK);
  await expect(buyer.getByText(`Use ${code} as the reference.`)).toBeVisible();
  // Both go into a banking app, so both copy, and the label says it worked.
  await buyer.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  // Windows hands line breaks back as CRLF.
  const clipboard = async () =>
    (await buyer.evaluate(() => navigator.clipboard.readText())).replace(
      /\r\n/g,
      "\n",
    );
  await buyer.getByRole("button", { name: "Copy bank details" }).click();
  await expect(buyer.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await clipboard()).toBe(BANK);
  await buyer.getByRole("button", { name: "Copy code" }).click();
  await expect(buyer.getByRole("button", { name: "Copied" })).toHaveCount(2);
  expect(await clipboard()).toBe(code);
  // The buyer can send the slip; the first message names the order.
  const wa = await buyer
    .getByRole("link", { name: "Message the seller on WhatsApp" })
    .getAttribute("href");
  expect(wa).toMatch(/^https:\/\/wa\.me\/94771234567\?text=/);
  // Code, items and total, so the seller can answer without the dashboard.
  const text = decodeURIComponent(wa!);
  expect(text).toContain(`about my order ${code}:`);
  expect(text).toMatch(/\nTotal \$[\d,.]+\n/);
  expect(text).toContain("I've paid by bank transfer.");

  // The seller sees where to send it and who to call, with transfer picked.
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Mark paid" }).first().click();
  const how = page.getByRole("region", { name: "Delivery and payment" });
  await expect(how).toContainText("Delivery · Bank transfer");
  await expect(how).toContainText("12 Galle Rd, Colombo 3");
  await expect(how.getByRole("link", { name: "077 123 4567" })).toHaveAttribute(
    "href",
    "tel:0771234567",
  );
  await expect(page.getByRole("radio", { name: "Transfer" })).toBeChecked();
  await confirmAndView(page);
  await expect(page.getByTestId("receipt-no")).toBeVisible();
});

test("a pickup and cash buyer sees no bank details, and a table store asks nothing", async ({
  page,
  browser,
}) => {
  const slug = await openVendor(page);
  await saveSettings(page, { mode: "Online store" });
  const online = page.getByRole("group", { name: "Online orders" });
  await online.getByLabel(/^Pickup/).check();
  await online.getByLabel(/^Cash on delivery/).check();
  await online.getByLabel(/^Bank transfer/).check();
  await page.getByLabel("Bank details").fill(BANK);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  const buyer = await newBuyer(browser, slug);
  await collector(buyer, buyerEmail());
  await buyer.goto("/" + slug);
  await add(buyer, "Mew ex");
  await reviewList(buyer);
  // One way to get it is a fact, not a question.
  await expect(buyer.getByText("Pickup only")).toBeVisible();
  await fillForm(buyer);
  await buyer.getByText("Cash at pickup", { exact: true }).click();
  await buyer.getByRole("button", { name: "Send to seller" }).click();
  await sent(buyer);
  await expect(buyer.getByText("Pickup · Cash at pickup")).toBeVisible();
  await expect(buyer.getByTestId("bank-details")).toHaveCount(0);
  // No number saved, no WhatsApp button.
  await expect(
    buyer.getByRole("link", { name: "Message the seller on WhatsApp" }),
  ).toHaveCount(0);

  // Back at a table, the same store's cart asks none of it.
  await saveSettings(page, { mode: "At a table" });
  const walkIn = await newBuyer(browser, slug);
  await add(walkIn, "Umbreon VMAX");
  await reviewList(walkIn);
  await expect(walkIn.getByText("Pickup only")).toHaveCount(0);
  await expect(walkIn.getByText("How will you pay?")).toHaveCount(0);
});
for (const width of [390, 1440])
  test(
    "unpaid transfer expires and releases the listing at " + width,
    async ({ page, browser }) => {
      test.setTimeout(80000);
      const slug = await openVendor(page);
      await saveSettings(page, { mode: "Online store" });
      await page
        .getByRole("group", { name: "Online orders" })
        .getByLabel(/^Bank transfer/)
        .check();
      await page.getByLabel("Bank details").fill(BANK);
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
      const viewport = { width, height: width === 390 ? 844 : 900 };
      await page.setViewportSize(viewport);
      const buyer = await browser.newPage({ viewport });
      await collector(buyer, buyerEmail());
      await buyer.goto("/" + slug);
      await add(buyer, "Mew ex");
      await reviewList(buyer);
      await expect(buyer.getByText(/Pay within 24 hours/)).toBeVisible();
      await fillForm(buyer);
      await buyer.getByRole("button", { name: "Send to seller" }).click();
      await sent(buyer);
      await expect(buyer.getByText("24-hour payment deadline")).toBeVisible();
      if (process.env.ACCOUNT_SHOTS)
        await buyer.screenshot({ path: ".data/deadline-" + width + ".png" });
      await page.goto("/dashboard");
      await page.getByRole("button", { name: "Accept order" }).click();
      await expect(
        page.getByRole("button", { name: "Accept order" }),
      ).toHaveCount(0);
      await expect
        .poll(() => expireTransfers(slug), { intervals: [500] })
        .toBe(1);
      await buyer.reload();
      await expect(
        buyer.getByText(/24-hour payment window ended/),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole("region", { name: "Recent orders" }),
      ).toContainText(/expired/i);
      await expect(page.getByRole("link", { name: "Mark paid" })).toHaveCount(
        0,
      );
      await buyer.goto("/" + slug);
      await expect(
        buyer.getByRole("button", { name: "Add Mew ex to your cart" }),
      ).toBeEnabled();
    },
  );
