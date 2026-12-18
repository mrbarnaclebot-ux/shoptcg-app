import { expect, test, type Page } from "@playwright/test";
import { newVendor, outboxLines, passwordSignIn } from "./auth";
import { hasDb, userExists } from "./db";
const fresh = () =>
  `e2e-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.test`;

// Links send after the response, so "nothing sent" needs a moment to be true.
const settle = (page: Page) => page.waitForTimeout(1500);

test("a stranger at the login page gets the same answer and nothing else", async ({
  page,
}) => {
  test.skip(!hasDb, "needs DATABASE_URL");
  const email = fresh();
  await passwordSignIn(page, email, "not-a-password");
  await expect(page.locator("#login-error")).toHaveText(
    /^Wrong email or password\./,
  );
  await page.goto("/login/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(
    page.getByText(/^If this address has an account, we sent a link/),
  ).toBeVisible();
  await settle(page);
  expect(await outboxLines(email)).toBe(0);
  expect(await userExists(email)).toBe(false);
});

test("the public send route is closed, so nobody can email links past our limits", async ({
  page,
}) => {
  const email = fresh();
  const res = await page.request.post("/api/auth/sign-in/magic-link", {
    data: { email, callbackURL: "/dashboard" },
  });
  expect(res.status()).toBe(404);
  // Password sign-in, sign-up and resets only run through our limited actions.
  for (const path of [
    "email-otp/send-verification-otp",
    "sign-in/email-otp",
    "sign-in/email",
    "sign-up/email",
    "request-password-reset",
    "reset-password",
  ])
    expect(
      (
        await page.request.post(`/api/auth/${path}`, {
          data: { email, password: "whatever-123", name: "x" },
        })
      ).status(),
    ).toBe(404);
  await settle(page);
  expect(await outboxLines(email)).toBe(0);
});

test("a mangled link is a join page or a 404, never an error", async ({
  page,
}) => {
  const res = await page.goto("/join/%E0%A4");
  expect(res?.status()).toBe(200);
  await expect(page).toHaveURL(/\/join$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect((await page.request.get("/%E0%A4")).status()).toBe(404);
  expect((await page.request.get("/some-store/item/%E0%A4")).status()).toBe(
    404,
  );
});

test("a returning vendor signs in with their password; email case doesn't matter", async ({
  page,
  browser,
}) => {
  const id = await newVendor(page);
  const other = await browser.newPage();
  await passwordSignIn(other, `e2e-${id}@example.test`);
  await expect(other.getByText("Your public page").first()).toBeVisible();
  // Typed in capitals, the same account.
  const third = await browser.newPage();
  await passwordSignIn(third, `E2E-${id}@EXAMPLE.TEST`);
  await expect(third.getByText("Your public page").first()).toBeVisible();
  // A wrong password says so, without saying whether the account exists.
  const fourth = await browser.newPage();
  await passwordSignIn(fourth, `e2e-${id}@example.test`, "wrong-password");
  await expect(fourth.locator("#login-error")).toHaveText(
    /^Wrong email or password\./,
  );
});

test("retired invite URLs cannot grant access", async ({ page }) => {
  await page.goto("/join/ABCD-1234-ABCD-1234");
  await expect(
    page.getByRole("button", { name: "Email me a code" }),
  ).toBeVisible();
  expect(
    (
      await page.request.get("/api/auth/magic-link/verify?token=expired")
    ).status(),
  ).toBe(404);
  expect(
    (await page.request.get("/admin", { maxRedirects: 0 })).status(),
  ).toBeLessThan(400);
});
