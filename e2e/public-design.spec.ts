import { expect, test } from "@playwright/test";
import { openVendor } from "./buyer";
test("an early skip reaches the streamed homepage", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#main", { waitUntil: "commit" });
  await expect(page.getByRole("main")).toBeFocused();
});

for (const width of [390, 1440]) {
  test(
    "public navigation, artwork and metadata at " + width,
    async ({ page, browser }) => {
      test.setTimeout(90000);
      const slug = await openVendor(page);
      const visitor = await browser.newPage({
        viewport: { width, height: 900 },
        hasTouch: width < 500,
        reducedMotion: width < 500 ? "no-preference" : "reduce",
      });
      try {
        for (const path of [
          "/",
          "/login",
          "/login/forgot",
          "/join",
          "/help",
          "/terms",
          "/" + slug,
        ]) {
          const response = await visitor.goto(path);
          if (path === "/")
            expect((await response!.text()).match(/<h1[ >]/gi)).toHaveLength(1);
          await expect(
            visitor.locator('link[rel="canonical"]'),
          ).toHaveJSProperty("href", new URL(path, visitor.url()).href);
          // Start keyboard navigation once the route is present, including
          // when the server streams the market after its loading shell.
          await expect(visitor.getByRole("main")).toBeVisible();
          await visitor.keyboard.press("Tab");
          const skip = visitor.getByRole("link", {
            name: "Skip to main content",
          });
          await expect(skip).toBeFocused();
          await visitor.keyboard.press("Enter");
          await expect(visitor.getByRole("main")).toBeFocused();
          expect(
            await visitor.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width);
          if (path === "/") {
            // The store shelf streams after the hero. Check its final layout, too.
            const shelfCard = visitor.locator(".shelf-card").first();
            if (await shelfCard.count()) {
              await expect(shelfCard).toHaveCSS("display", "block");
              expect(
                await visitor.evaluate(
                  () => document.documentElement.scrollWidth,
                ),
              ).toBeLessThanOrEqual(width);
            }
            const schema = await visitor
              .locator('script[type="application/ld+json"]')
              .textContent();
            expect(JSON.parse(schema!)["@type"]).toBe("WebSite");
            const fan = visitor.locator(".fan img");
            await expect(fan).toHaveCount(3);
            await expect
              .poll(() =>
                fan.evaluateAll((images) =>
                  images.every(
                    (el) => (el as HTMLImageElement).naturalWidth > 0,
                  ),
                ),
              )
              .toBe(true);
            await expect(visitor.locator(".front")).toHaveCSS(
              "visibility",
              "visible",
            );
            if (process.env.ACCOUNT_SHOTS)
              await visitor.screenshot({
                path: ".data/jhero-" + width + ".jpg",
              });
            await visitor.locator(".front").click();
            await expect(visitor.getByRole("dialog")).toBeVisible();
            await visitor.keyboard.press("Escape");
          }
        }
        const item = visitor.locator("[data-tile] a").first();
        const href = await item.getAttribute("href");
        await item.click();
        await expect(visitor).toHaveURL(new URL(href!, visitor.url()).href);
        await expect(visitor.locator('link[rel="canonical"]')).toHaveAttribute(
          "href",
          visitor.url(),
        );
        await visitor.goBack();
        await expect(visitor.locator("[data-tile]").first()).toBeVisible();
        const missing = await visitor.goto("/not-a-store-" + slug);
        expect(missing?.status()).toBe(404);
        await expect(
          visitor.getByRole("link", { name: "Go to tcgmart.app" }),
        ).toBeVisible();
        expect(
          await visitor.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        if (process.env.ACCOUNT_SHOTS)
          await visitor.screenshot({ path: ".data/missing-" + width + ".jpg" });
      } finally {
        await visitor.close();
      }
    },
  );
}
