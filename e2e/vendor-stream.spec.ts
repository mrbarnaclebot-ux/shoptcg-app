import { test, expect } from "@playwright/test";
import { collector, uniqueHandle } from "./auth";

test("the store stream rejects both guests and collector-only accounts", async ({
  page,
}) => {
  const status = async () =>
    (await page.request.get("/api/live/store", { timeout: 5000 })).status();
  expect(await status()).toBe(401);
  await collector(page, uniqueHandle() + "@example.test");
  expect(await status()).toBe(401);
});
