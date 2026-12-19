import { describe, expect, test, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
import { instagramLink, normalizeId, openId, sealId } from "./vendor-kyc";

describe("vendor identity", () => {
  test("accepts only Instagram profile links", () => {
    expect(
      instagramLink("https://instagram.com/Card.Shop/?utm_source=test"),
    ).toBe("https://www.instagram.com/card.shop/");
    for (const link of [
      "https://instagram.com.evil.test/foo",
      "http://instagram.com/foo",
      "https://instagram.com/p/abc",
      "https://user@instagram.com/foo",
      "https://instagram.com/stories",
      "not a link",
    ]) {
      expect(instagramLink(link)).toBeNull();
    }
  });
  test("validates and re-encodes images", async () => {
    const png = await sharp({
      create: { width: 80, height: 50, channels: 3, background: "#aaa" },
    })
      .png()
      .toBuffer();
    const jpeg = await normalizeId(
      new File([new Uint8Array(png)], "id.png", { type: "image/png" }),
    );
    expect((await sharp(jpeg).metadata()).format).toBe("jpeg");
    await expect(
      normalizeId(new File(["not an image"], "id.png")),
    ).rejects.toThrow();
    await expect(
      normalizeId(new File([new Uint8Array(2 * 1024 * 1024 + 1)], "id.png")),
    ).rejects.toThrow();
    await expect(normalizeId(null)).rejects.toThrow();
  });
  test("encrypts images and rejects tampering", () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-encryption");
    try {
      const data = Buffer.from("private id");
      const sealed = sealId(data);
      expect(sealed).not.toContain(data.toString());
      expect(openId(sealed)).toEqual(data);
      const corrupted = Buffer.from(sealed, "base64");
      corrupted[corrupted.length - 1] ^= 1;
      expect(() => openId(corrupted.toString("base64"))).toThrow();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
