import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { OUTBOX } from "../playwright.config";

async function links(email: string) {
  const lines = await readFile(OUTBOX, "utf8").catch(() => "");
  return lines
    .split("\n")
    .filter(
      (l) =>
        l.startsWith(`${email} `) &&
        (l.includes("/api/auth/magic-link") ||
          l.includes("/login/reset") ||
          l.includes("/login/email")),
    )
    .map((l) => l.split(" ")[1]);
}

/**
 * Runs `send`, then waits for the sign-in link it caused. Links go out after
 * the response, so reading straight away could return an older, spent one.
 */
export async function newLink(email: string, send: () => Promise<unknown>) {
  const before = (await links(email)).length;
  await send();
  let url: string | undefined;
  await expect
    .poll(async () => (url = (await links(email))[before]))
    .toBeTruthy();
  return url!;
}

/** Waits for a link-less notice ("request-received", ...) to this address. */
export async function noticeSent(email: string, kind: string) {
  await expect
    .poll(async () =>
      (await readFile(OUTBOX, "utf8").catch(() => ""))
        .split("\n")
        .includes(`${email} notice:${kind}`),
    )
    .toBe(true);
}

/** Lines the outbox holds for this address; to prove nothing was sent. */
export async function outboxLines(email: string) {
  const lines = await readFile(OUTBOX, "utf8").catch(() => "");
  return lines.split("\n").filter((l) => l.startsWith(`${email} `)).length;
}

/** Every e2e account's password. */
export const PASSWORD = "e2e-password-1";

/** Fills a new password twice and saves it (welcome, reset). */
export async function choosePassword(page: Page, button: string) {
  await page
    .getByLabel("Password", { exact: true })
    .or(page.getByLabel("New password"))
    .fill(PASSWORD);
  await page.getByLabel("Type it again").fill(PASSWORD);
  await page.getByRole("button", { name: button }).click();
}

/** Email and password on /login. */
export async function passwordSignIn(
  page: Page,
  email: string,
  password = PASSWORD,
) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function verifyCollector(
  page: Page,
  email: string,
  fromJoin = false,
) {
  if (!fromJoin) await page.goto("/join");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByLabel("Sign-in code")).toBeVisible();
  const code = (await readFile(OUTBOX, "utf8"))
    .split("\n")
    .filter((l) => l.startsWith(email + " code:"))
    .at(-1)!
    .split("code:")[1]
    .trim();
  await page.getByLabel("Sign-in code").fill(code);
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await page.waitForURL(/\/account(?:\/profile\?.*)?$/);
}
export function uniqueHandle(prefix = "cards") {
  return (
    prefix +
    Array.from({ length: 12 }, () =>
      String.fromCharCode(97 + Math.floor(Math.random() * 26)),
    ).join("")
  );
}
export async function collector(
  page: Page,
  email: string,
  handle = uniqueHandle(),
) {
  await verifyCollector(page, email);
  if (new URL(page.url()).pathname === "/account/profile") {
    await page.getByLabel("Display name").fill("Test Collector");
    await page.getByLabel("Public username").fill(handle);
    await page.getByRole("button", { name: "Save and continue" }).click();
  }
  await expect(page.getByRole("heading", { name: "My account" })).toBeVisible();
}
export async function signIn(page: Page, email: string) {
  await collector(page, email);
  await page.goto("/dashboard");
}
export async function admit(page: Page, email: string) {
  await collector(page, email);
  expect((await page.request.post("/api/e2e/approve")).ok()).toBe(true);
  await page.goto("/welcome");
}
export async function newVendor(page: Page) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const email = `e2e-${id}@example.test`;
  await admit(page, email);
  await expect(page).toHaveURL(/\/welcome/);
  await choosePassword(page, "Save password");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByLabel("Store name").fill(`E2E Cards ${id}`);
  await page.getByLabel("Store link").fill(`e2e-${id}`);
  await page.getByRole("button", { name: "Create store" }).click();
  await expect(page.getByText("Your public page")).toBeVisible();
  return id;
}
