import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openVendor } from "./buyer";
import { foreignPrinting, hasDb } from "./db";

for (const [width, lang, tag] of [
  [390, "ja", "JP"],
  [1440, "zh", "CN"],
] as const) {
  test(
    "inspect a " +
      tag +
      " printing and return to its filtered store at " +
      width,
    async ({ page, browser, request }) => {
      test.skip(!hasDb, "Requires the isolated listing fixture");
      test.setTimeout(70000);
      const slug = await openVendor(page);
      const id = await foreignPrinting(slug, lang);
      const path = "/" + slug + "/item/" + id;
      const map = await request.get("/sitemap.xml");
      expect(map.status()).toBe(200);
      expect(await map.text()).toContain(path);
      const context = await browser.newContext({
        viewport: { width, height: 844 },
        reducedMotion: width === 390 ? "reduce" : "no-preference",
      });
      const visitor = await context.newPage();
      try {
        await visitor.goto("/" + slug);
        const shot = async (name: string) => {
          if (process.env.ACCOUNT_SHOTS)
            await visitor.screenshot({
              path: ".data/collector-" + name + "-" + width + ".png",
            });
        };
        await expect(visitor.locator("[data-tile]").first()).toBeVisible();
        await visitor.evaluate(() => document.fonts.ready);
        expect(
          await visitor
            .locator("[data-tile]")
            .first()
            .evaluate((e) => e.getBoundingClientRect().top),
        ).toBeLessThanOrEqual(440);
        await shot("store");
        await visitor.getByText("Store info", { exact: true }).click();
        await expect(visitor.getByText(/Seller’s exchange rate/)).toBeVisible();
        await visitor.getByText("Store info", { exact: true }).click();
        await visitor.getByRole("link", { name: tag, exact: true }).click();
        await expect(
          visitor.getByRole("link", { name: "Clear 1 filter" }),
        ).toBeVisible();
        const source = visitor.locator('a[href="' + path + '"]').first();
        await source.focus();
        const top = await source.evaluate(async (e) => {
          await Promise.allSettled(
            (e.closest("[data-tile]")?.getAnimations() ?? []).map(
              (a) => a.finished,
            ),
          );
          return e.getBoundingClientRect().top;
        });
        await visitor.keyboard.press("Enter");
        await expect(visitor).toHaveURL(new RegExp(id + "$"));
        const trigger = visitor.getByRole("button", {
          name: "View Charizard ex " + tag + " full size",
        });
        await expect(trigger).toBeVisible();
        await trigger.focus();
        await visitor.keyboard.press("Enter");
        await expect(visitor.getByRole("dialog")).toBeVisible();
        await visitor.getByRole("button", { name: "Zoom photo" }).click();
        await visitor.getByRole("button", { name: "Bottom right" }).click();
        await visitor
          .locator("dialog[open] img")
          .evaluate((el: HTMLImageElement) => el.decode());
        await shot("zoom");
        await visitor.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
        await visitor.evaluate(() => scrollTo(0, 0));
        await shot("item");
        const scan = await new AxeBuilder({ page: visitor }).analyze();
        expect(
          scan.violations
            .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
            .map((v) => [v.id, v.nodes.map((n) => n.target)]),
        ).toEqual([]);
        for (const w of [320, 390, 430, 768, 1440]) {
          await visitor.setViewportSize({ width: w, height: 844 });
          expect(
            await visitor.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(w);
        }
        await visitor.setViewportSize({ width, height: 844 });
        await visitor
          .getByRole("link", { name: "Back to store" })
          .press("Enter");
        await expect(source).toBeFocused();
        await expect
          .poll(async () =>
            Math.abs(
              (await source.evaluate((e) => e.getBoundingClientRect().top)) -
                top,
            ),
          )
          .toBeLessThan(5);
        await visitor.getByRole("link", { name: "Clear 1 filter" }).click();
        await expect(visitor).toHaveURL(new RegExp("/" + slug + "$"));

        // A previous store visit must never send a shared link back to Help.
        await visitor.goto("/help");
        await visitor.goto(path);
        await visitor.getByRole("link", { name: "90 days" }).click();
        await expect(visitor).toHaveURL(/range=90$/);
        await visitor.getByRole("link", { name: "Back to store" }).click();
        await expect(visitor).toHaveURL(new RegExp("/" + slug + "$"));
        await expect(source).toBeVisible();
        await visitor.goBack();
        await expect(visitor).toHaveURL(
          new URL(path + "?range=90", visitor.url()).href,
        );
        await expect(trigger).toBeVisible();
        const backLink = visitor.getByRole("link", { name: "Back to store" });
        await expect(backLink).toBeVisible();
        expect((await backLink.boundingBox())!.width).toBeLessThan(210);
      } finally {
        await context.close();
      }
    },
  );
}
