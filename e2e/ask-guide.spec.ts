import { expect, test } from "@playwright/test";
import { newVendor } from "./auth";

// E2E builds answer from a fixed reply (src/lib/help-ask.ts), never a model.
test("a signed-in seller asks the guide and is pointed at the topic", async ({
  page,
  browser,
}) => {
  await newVendor(page);
  await page.goto("/help");
  await page.getByLabel("Your question").fill("How do I void a sale?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText(/tap "Void sale"/)).toBeVisible();
  await page.getByRole("link", { name: "Read Carts and sales" }).click();
  await expect(page).toHaveURL(/#carts$/);

  // Signed out there is no box, and the endpoint refuses.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/help");
  await expect(visitor.getByRole("heading", { name: "Help" })).toBeVisible();
  await expect(visitor.getByLabel("Your question")).toHaveCount(0);
  const res = await visitor.request.post("/api/help-ask", {
    data: { q: "hello there" },
    headers: { origin: new URL(visitor.url()).origin },
  });
  expect(res.status()).toBe(401);
});
