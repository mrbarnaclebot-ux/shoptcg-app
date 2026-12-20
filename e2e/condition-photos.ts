import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
export async function checkAuctionAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations
      .filter((v) => v.impact === "critical" || v.impact === "serious")
      .map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
}
import sharp from "sharp";
export async function conditionPhotos(page: Page, duplicate = false) {
  for (const side of ["Front", "Back"]) {
    const buffer = await sharp({
      create: {
        width: 600,
        height: 840,
        channels: 3,
        background: duplicate || side === "Front" ? "red" : "blue",
      },
    })
      .png()
      .toBuffer();
    await page
      .getByLabel(side + " photo", { exact: true })
      .setInputFiles({ name: side + ".png", mimeType: "image/png", buffer });
  }
}
