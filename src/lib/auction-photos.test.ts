import sharp from "sharp";
import { test, expect } from "vitest";
import { readConditionPhotos } from "./auction-photos";

async function image(background: string, width = 600, height = 840) {
  const data = await sharp({
    create: { width, height, channels: 3, background },
  })
    .withMetadata()
    .png()
    .toBuffer();
  return new File([new Uint8Array(data)], "photo.png", { type: "image/png" });
}
test("auction photos require two different uploads of sufficient size, never a catalog URL", async () => {
  const form = new FormData();
  form.set("front", "https://example.test/catalog.jpg");
  await expect(readConditionPhotos(form)).rejects.toThrow(/front/);
  form.set("front", new File(["invalid"], "test.jpg", { type: "image/jpeg" }));
  await expect(readConditionPhotos(form)).rejects.toThrow(/JPEG/);
  form.set(
    "front",
    new File([new Uint8Array(2 * 1024 * 1024 + 1)], "test.jpg"),
  );
  await expect(readConditionPhotos(form)).rejects.toThrow(/2 MB/);
  form.set("front", await image("red", 479));
  await expect(readConditionPhotos(form)).rejects.toThrow(/480/);
  const front = await image("red");
  form.set("front", front);
  await expect(readConditionPhotos(form)).rejects.toThrow(/back/);
  form.set("back", front);
  await expect(readConditionPhotos(form)).rejects.toThrow(/different/);
});
test("condition photos preserve aspect ratio and remove camera metadata", async () => {
  const form = new FormData();
  form.set("front", await image("red", 1600, 2400));
  form.set("back", await image("blue"));
  const photos = await readConditionPhotos(form);
  const meta = await sharp(photos.front).metadata();
  expect([meta.format, meta.width, meta.height, meta.exif]).toEqual([
    "webp",
    1200,
    1800,
    undefined,
  ]);
  expect((await sharp(photos.back).metadata()).exif).toBeUndefined();
});
