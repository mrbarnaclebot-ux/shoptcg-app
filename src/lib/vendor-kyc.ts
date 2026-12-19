import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import sharp from "sharp";
import { sniff } from "@/lib/store-image";

import { ID_MAX_BYTES } from "@/lib/vendor-files";
export function instagramLink(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== "https:" ||
      !["instagram.com", "www.instagram.com"].includes(
        url.hostname.toLowerCase(),
      ) ||
      url.username ||
      url.password ||
      url.port ||
      !/^\/[a-zA-Z0-9._]{1,30}\/?$/.test(url.pathname)
    )
      return null;
    const handle = url.pathname.replaceAll("/", "").toLowerCase();
    if (
      [
        "accounts",
        "explore",
        "p",
        "reel",
        "reels",
        "stories",
        "direct",
      ].includes(handle)
    )
      return null;
    return "https://www.instagram.com/" + handle + "/";
  } catch {
    return null;
  }
}

// Re-encode uploads to remove metadata and reject disguised files and oversized images.
export async function normalizeId(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size || file.size > ID_MAX_BYTES)
    throw new Error("Choose two ID images, up to 2 MB each.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const format = sniff(bytes);
  if (!format) throw new Error("Use JPEG, PNG or WebP ID images.");
  try {
    const image = sharp(bytes, { limitInputPixels: 25_000_000 });
    const meta = await image.metadata();
    if (meta.format !== format || (meta.pages ?? 1) > 1) throw Error();
    return await image
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    throw new Error("An ID image could not be read. Choose another image.");
  }
}

function key() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("ID storage is unavailable.");
  return Buffer.from(
    hkdfSync("sha256", secret, "", "tcgmart/vendor-id/v1", 32),
  );
}
export function sealId(bytes: Buffer) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}
export function openId(value: string) {
  const bytes = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]);
}
