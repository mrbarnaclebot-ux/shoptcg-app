import { ImageError, processPhoto } from "./store-image";
import { putImage, dropImage, type StoredImage } from "./image-store";
import { photoAllowed } from "./export-limit";

export type ConditionPhotos = { front: StoredImage; back: StoredImage };

export async function readConditionPhotos(form: FormData) {
  const read = async (side: "front" | "back") => {
    const file = form.get(side);
    if (!(file instanceof File) || !file.size)
      throw new ImageError(
        "Add a photo of the " + side + " of the actual item.",
      );
    if (file.size > 2 * 1024 * 1024)
      throw new ImageError(
        "The " + side + " photo is over 2 MB. Choose a smaller file.",
      );
    return processPhoto(new Uint8Array(await file.arrayBuffer()), true);
  };
  const front = await read("front");
  const back = await read("back");
  if (front.equals(back))
    throw new ImageError("Use different photos for the front and back.");
  return { front, back };
}

export async function storeConditionPhotos(
  form: FormData,
  storeId: string,
): Promise<ConditionPhotos> {
  if (!photoAllowed(storeId))
    throw new ImageError("Too many uploads. Try again in an hour.");
  const images = await readConditionPhotos(form);
  const front = await putImage(images.front, "auction-front.webp");
  try {
    const back = await putImage(images.back, "auction-back.webp");
    return { front, back };
  } catch (error) {
    await dropImage(front.fileId);
    throw error;
  }
}
export async function discardPhotos(photos: ConditionPhotos) {
  await Promise.all([
    dropImage(photos.front.fileId),
    dropImage(photos.back.fileId),
  ]);
}
