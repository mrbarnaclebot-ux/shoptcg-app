import { expect, test } from "@playwright/test";
import {
  openVendor,
  add,
  reviewList,
  fillForm,
  sent,
  buyerEmail,
} from "./buyer";
import { saveSettings } from "./settings";
import { collector } from "./auth";
import AxeBuilder from "@axe-core/playwright";
for (const width of [390, 1440])
  test(
    "retail sale, stale cart and role switch at " + width,
    async ({ page, browser }) => {
      test.setTimeout(100000);
      const viewport = { width, height: width === 390 ? 844 : 900 };
      const capture = async (name: string) => {
        await page.setViewportSize(viewport);
        await page.waitForTimeout(350);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        if (process.env.ACCOUNT_SHOTS)
          await page.screenshot({
            path: ".data/new-" + name + "-" + width + ".png",
            fullPage: true,
          });
      };
      const slug = await openVendor(page);
      await saveSettings(page, { mode: "Online store" });
      await page.goto("/dashboard/inventory?q=Mew");
      await capture("inventory");
      const workspace = page.getByRole("navigation", { name: "Workspace" });
      await workspace.getByRole("link", { name: "Collector" }).click();
      await expect(
        page.getByRole("heading", { name: "My account" }),
      ).toBeVisible();
      await capture("collector");
      await workspace.getByRole("link", { name: "Seller" }).click();
      await expect(page).toHaveURL(/dashboard\/inventory\?q=Mew/);
      await page.getByRole("link", { name: "Start a storewide sale" }).click();
      await page
        .getByLabel(/End of sale/)
        .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
      await page.getByRole("button", { name: "Review sale" }).click();
      await capture("promotion");
      const issues = await new AxeBuilder({ page }).analyze();
      expect(
        issues.violations
          .filter((x) => x.impact === "serious" || x.impact === "critical")
          .map((x) => x.id),
      ).toEqual([]);
      await page.getByRole("button", { name: "Start 15% sale now" }).click();
      await expect(
        page.getByRole("button", { name: "Pause sale" }),
      ).toBeVisible();
      const buyer = await browser.newPage({ viewport });
      await collector(buyer, buyerEmail());
      await buyer.goto("/" + slug);
      await expect(buyer.getByText(/15% off available/)).toBeVisible();
      const productLink = await buyer
        .locator("[data-tile] a")
        .filter({ hasText: "Mew ex" })
        .first()
        .getAttribute("href");
      const offer = async () => {
        const response = await buyer.request.get(productLink!);
        const match = (await response.text()).match(
          /<script type="application\/ld\+json">([^<]+)<\/script>/,
        );
        return JSON.parse(match![1]).offers;
      };
      expect(await offer()).toMatchObject({
        price: "40.89",
        priceCurrency: "USD",
      });
      await add(buyer, "Mew ex");
      await reviewList(buyer);
      await expect(
        buyer.getByText("$40.89", { exact: true }).first(),
      ).toBeVisible();
      await fillForm(buyer);
      await page.getByRole("button", { name: "Pause sale" }).click();
      await expect(
        page.getByRole("button", { name: "Resume sale" }),
      ).toBeVisible();
      expect(await offer()).toMatchObject({ price: "48.10" });
      await buyer.getByRole("button", { name: "Send to seller" }).click();
      await expect(buyer.getByText(/Prices changed/)).toBeVisible();
      await expect(
        buyer.getByText("$48.10", { exact: true }).first(),
      ).toBeVisible();
      await page.getByRole("button", { name: "Resume sale" }).click();
      await expect(
        page.getByRole("button", { name: "Pause sale" }),
      ).toBeVisible();
      await buyer.reload();
      await expect(
        buyer.getByText("$40.89", { exact: true }).first(),
      ).toBeVisible();
      await fillForm(buyer);
      await buyer.getByRole("button", { name: "Send to seller" }).click();
      await sent(buyer);
      await page.getByRole("button", { name: "End sale" }).click();
      await page.getByRole("button", { name: "Confirm end sale" }).click();
      await expect(
        page.getByRole("button", { name: "Review sale" }),
      ).toBeVisible();
      await page.goto("/dashboard");
      await expect(
        page.getByRole("button", { name: "Accept order" }),
      ).toBeVisible();
      await capture("new-order");
      expect(await offer()).toBeUndefined();
      await page.getByRole("link", { name: "Mark paid" }).first().click();
      await expect(page.getByText(/Storewide sale applied/)).toBeVisible();
      await expect(
        page.getByRole("button", { name: /Mark paid.*40.89/ }),
      ).toBeVisible();
    },
  );
