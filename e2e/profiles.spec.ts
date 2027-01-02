import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { verifyCollector, uniqueHandle } from "./auth";
import { checkAuctionAccessibility } from "./condition-photos";

for (const width of [390, 1440])
  test("collector profile setup and edits at " + width, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: 900 });
    const username = uniqueHandle(),
      email = username + "@example.test";
    await verifyCollector(page, email);
    const name = page.getByLabel("Display name");
    const handle = page.getByLabel("Public username");
    const save = page.getByRole("button", { name: "Save and continue" });
    await expect(handle).toHaveValue("");
    await checkAuctionAccessibility(page);
    await name.fill("Mira..7");
    await handle.fill(username);
    await save.click();
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription(/follow a period/);
    await expect(handle).toHaveValue(username);
    await name.fill("Mira.7");
    await expect(name).toHaveAttribute("aria-invalid", "false");
    await handle.fill("admin");
    await save.click();
    await expect(
      page.getByRole("alert").filter({ hasText: "another username" }),
    ).toBeVisible();
    await handle.fill(username.toUpperCase());
    const photo = await sharp({
      create: { width: 220, height: 220, channels: 3, background: "#eb6214" },
    })
      .png()
      .toBuffer();
    await page.getByLabel("Profile photo").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: photo,
    });
    await save.click();
    await expect(page).toHaveURL("/account");
    const avatar = page.getByRole("link", { name: "Edit collector profile" });
    await expect(avatar.locator("img")).toHaveAttribute(
      "src",
      /^data:image\/webp;base64,/,
    );
    await avatar.click();
    await expect(name).toHaveValue("Mira.7");
    await expect(handle).toHaveValue(username);
    await expect(handle).not.toBeEditable();
    await name.fill("Mira");
    await page.getByLabel("Remove current photo").check();
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(
      page.getByText("Profile saved", { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(name).toHaveValue("Mira");
    await expect(avatar).toHaveAccessibleName("Edit collector profile M");
    if (process.env.ACCOUNT_SHOTS)
      await page.screenshot({
        path: ".data/profile-" + width + ".png",
        fullPage: true,
      });
    await checkAuctionAccessibility(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
