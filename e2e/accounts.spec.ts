import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { admin } from "../playwright.config";
import {
  choosePassword,
  admit,
  collector,
  newLink,
  newVendor,
  noticeSent,
  PASSWORD,
  passwordSignIn,
} from "./auth";
import { confirmAndView, openVendor, pay, reviewSale } from "./buyer";
import { hasDb, userExists } from "./db";

const fresh = () =>
  `e2e-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.test`;

async function forgot(page: import("@playwright/test").Page, email: string) {
  return newLink(email, async () => {
    await page.goto("/login/forgot");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect(
      page.getByText("Check your email.", { exact: true }),
    ).toBeVisible();
  });
}

test("forgot password: the link sets a new one once, and only the new one works", async ({
  page,
  browser,
}) => {
  const id = await newVendor(page);
  const email = `e2e-${id}@example.test`;
  const other = await browser.newPage();
  const link = await forgot(other, email);
  expect(link).toContain("/login/reset?token=");
  await other.goto(link);
  const next = "a-brand-new-password";
  await other.getByLabel("New password").fill(next);
  await other.getByLabel("Type it again").fill("not-the-same");
  await other.getByRole("button", { name: "Save and sign in" }).click();
  await expect(other.locator("#password-error")).toHaveText(/don't match/);
  await other.getByLabel("New password").fill(next);
  await other.getByLabel("Type it again").fill(next);
  await other.getByRole("button", { name: "Save and sign in" }).click();
  await expect(other.getByText("Your public page").first()).toBeVisible();

  // Spent: the same link can't set another.
  const again = await browser.newPage();
  await again.goto(link);
  await choosePassword(again, "Save and sign in");
  await expect(again.getByText(/expired or was already used/)).toBeVisible();

  // The old password is gone and the new one works.
  const fresh1 = await browser.newPage();
  await passwordSignIn(fresh1, email, PASSWORD);
  await expect(fresh1.locator("#login-error")).toBeVisible();
  await passwordSignIn(fresh1, email, next);
  await expect(fresh1.getByText("Your public page").first()).toBeVisible();
});

test("changing the password needs the current one and signs out other devices", async ({
  page,
  browser,
}) => {
  const id = await newVendor(page);
  const email = `e2e-${id}@example.test`;
  const phone = await browser.newPage();
  await passwordSignIn(phone, email);
  await expect(phone.getByText("Your public page").first()).toBeVisible();

  await page.goto("/dashboard/settings/account");
  const form = page.getByRole("region", { name: "Change password" });
  await form.getByLabel("Current password").fill("wrong-current");
  await form.getByLabel("New password").fill("changed-password-9");
  await form.getByLabel("Type it again").fill("changed-password-9");
  await form.getByRole("button", { name: "Change password" }).click();
  await expect(form.getByRole("alert")).toHaveText(/isn't right/);
  await form.getByLabel("Current password").fill(PASSWORD);
  await form.getByLabel("New password").fill("changed-password-9");
  await form.getByLabel("Type it again").fill("changed-password-9");
  await form.getByRole("button", { name: "Change password" }).click();
  await expect(form.getByRole("status")).toHaveText(/Password changed/);

  // This device stays in; the other one is out.
  await page.goto("/dashboard");
  await expect(page.getByText("Your public page").first()).toBeVisible();
  await phone.goto("/dashboard");
  await expect(phone).toHaveURL(/\/login/);
  await passwordSignIn(phone, email, "changed-password-9");
  await expect(phone.getByText("Your public page").first()).toBeVisible();
});

test("an account without a password is asked to set one", async ({ page }) => {
  // Joins but leaves /welcome without choosing one, like the old link-only accounts.
  const email = fresh();
  await admit(page, email);
  await expect(page).toHaveURL(/\/welcome/);
  await page.goto("/dashboard");
  const nudge = page.getByRole("region", { name: "Set a password" });
  await nudge.getByRole("link", { name: "Set password" }).click();
  await choosePassword(page, "Save password");
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(nudge).toHaveCount(0);
  await page.context().clearCookies();
  await passwordSignIn(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
});

test("a customer needs an independent seller review before opening a store", async ({
  page,
  browser,
}) => {
  const email = fresh();
  await collector(page, email);
  for (const path of [
    "/dashboard/auctions",
    "/dashboard/inventory",
    "/dashboard/settings",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/account$/);
    await expect(
      page.getByRole("navigation", { name: "Dashboard" }),
    ).toHaveCount(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(
    page.getByRole("dialog").getByRole("link", { name: "My account" }),
  ).toBeVisible();
  await expect(page.locator('a[href^="/dashboard"]')).toHaveCount(0);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/account$/);
  await expect(
    page.getByRole("link", { name: /^(Admin|Dashboard|Inventory)$/ }),
  ).toHaveCount(0);
  await page.getByLabel("Account menu").click();
  await page.getByRole("link", { name: "Request vendor access" }).click();
  await expect(
    page.getByRole("heading", { name: "Vendor access", exact: true }),
  ).toBeVisible();
  if (process.env.ACCOUNT_SHOTS) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: ".data/vendor-request-phone.png",
      fullPage: true,
    });
  }
  await page
    .getByLabel("Instagram profile link")
    .fill("https://www.instagram.com/bluecards/");
  await page.getByLabel("ID front").setInputFiles({
    name: "large.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
  });
  await expect(
    page.getByText("This image is over 2 MB. Choose a smaller file."),
  ).toBeVisible();
  const image = {
    name: "id.png",
    mimeType: "image/png",
    buffer: await sharp({
      create: { width: 320, height: 200, channels: 3, background: "#aaa" },
    })
      .png()
      .toBuffer(),
  };
  await page.getByLabel("ID front").setInputFiles(image);
  await page.getByLabel("ID back").setInputFiles(image);
  const profile = page.getByLabel("Instagram profile link");
  await profile.fill("https://example.test/");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText(/valid HTTPS Instagram/)).toBeVisible();
  await expect(profile).toHaveValue("https://example.test/");
  await profile.fill("https://www.instagram.com/bluecards/");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText(/Pending review/)).toBeVisible();
  const reviewer = await browser.newPage();
  await collector(reviewer, admin(5));
  await reviewer.getByLabel("Account menu").click();
  await reviewer.getByRole("link", { name: "Admin", exact: true }).click();
  await expect(
    reviewer.getByRole("heading", { name: "Admin", exact: true }),
  ).toBeVisible();
  await expect(
    reviewer.getByRole("link", { name: "Dashboard", exact: true }),
  ).toHaveCount(0);
  const row = reviewer.locator("form").filter({ hasText: email });
  const idUrl = await row
    .getByRole("link", { name: /View ID front/ })
    .getAttribute("href");
  expect(idUrl).toBeTruthy();
  expect((await page.request.get(idUrl!)).status()).toBe(404);
  const imageResponse = await reviewer.request.get(idUrl!);
  expect(imageResponse.status()).toBe(200);
  expect(imageResponse.headers()["cache-control"]).toContain("no-store");
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(row).toHaveCount(0);
  expect((await reviewer.request.get(idUrl!)).status()).toBe(404);
  await page.goto("/dashboard");
  await expect(page.getByLabel("Store name")).toBeVisible();
});

test("a vendor moves to a new email: the link confirms it, the old one is told", async ({
  page,
  browser,
}) => {
  const id = await newVendor(page);
  const old = `e2e-${id}@example.test`;
  const next = fresh();
  await page.goto("/dashboard/settings/account");
  const form = page.getByRole("region", { name: "Change email" });
  await form.getByLabel("New email").fill(admin(0));
  await form.getByLabel("Your password").fill(PASSWORD);
  await form.getByRole("button", { name: "Send confirm link" }).click();
  await expect(form.getByRole("alert")).toHaveText(/can't be used/);
  await form.getByLabel("New email").fill(next);
  await form.getByLabel("Your password").fill("wrong-password");
  await form.getByRole("button", { name: "Send confirm link" }).click();
  await expect(form.getByRole("alert")).toHaveText(/isn't right/);
  const link = await newLink(next, async () => {
    await form.getByLabel("Your password").fill(PASSWORD);
    await form.getByRole("button", { name: "Send confirm link" }).click();
    await expect(form.getByRole("status")).toContainText(next);
  });

  // Opening the link alone changes nothing; the button does, once.
  const inbox = await browser.newPage();
  await inbox.goto(link);
  expect(await userExists(next)).toBe(false);
  await inbox.getByRole("button", { name: "Confirm new email" }).click();
  await expect(inbox.getByText(`Done. Sign in with ${next}`)).toBeVisible();
  await noticeSent(old, "email-changed");
  await inbox.goto(link);
  await inbox.getByRole("button", { name: "Confirm new email" }).click();
  await expect(inbox.getByText(/expired or was already used/)).toBeVisible();

  const fresh2 = await browser.newPage();
  await passwordSignIn(fresh2, old);
  await expect(fresh2.locator("#login-error")).toBeVisible();
  await passwordSignIn(fresh2, next);
  await expect(fresh2.getByText("Your public page").first()).toBeVisible();
});

test("a vendor with sales deletes their account and everything under it", async ({
  page,
  browser,
}) => {
  test.skip(!hasDb, "needs DATABASE_URL");
  const slug = await openVendor(page);
  const email = `${slug}@example.test`;
  // A real sale, so the delete has to get through receipts and the ledger.
  await reviewSale(page, browser, slug, ["Mew ex"]);
  await pay(page, "Cash");
  await confirmAndView(page);
  await expect(page.getByTestId("receipt-no")).toBeVisible();

  await page.goto("/dashboard/settings/account");
  // Folded away at the bottom of the page.
  await page.getByText("Delete account", { exact: true }).click();
  const form = page.getByRole("region", { name: "Delete account" });
  await form.getByLabel(/Type .delete my account./).fill("delete it");
  await form.getByLabel("Your password").fill(PASSWORD);
  await form.getByRole("button", { name: "Delete my account" }).click();
  await expect(form.getByRole("alert")).toHaveText(/to confirm/);
  await form.getByLabel(/Type .delete my account./).fill("delete my account");
  await form.getByLabel("Your password").fill(PASSWORD);
  await form.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/login\?deleted=1/);
  await expect(page.getByText("Your account was deleted.")).toBeVisible();

  expect(await userExists(email)).toBe(false);
  await noticeSent(email, "account-deleted");
  expect((await page.request.get(`/${slug}`)).status()).toBe(404);
  await passwordSignIn(page, email);
  await expect(page.locator("#login-error")).toBeVisible();
});
