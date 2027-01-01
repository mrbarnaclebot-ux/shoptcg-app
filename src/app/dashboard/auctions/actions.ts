"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireStore } from "@/lib/session";
import {
  storeConditionPhotos,
  discardPhotos,
  type ConditionPhotos,
} from "@/lib/auction-photos";
import { ImageError } from "@/lib/store-image";
import { publish, settle, validateTerms } from "@/lib/auctions";
import { getDb } from "@/db";
import { auctionOptions } from "./options";
import { access } from "@/lib/access";

export async function searchItems(query: string) {
  const { user, store } = await requireStore();
  const db = getDb();
  if (!(await access(db, user.id))?.auctioneer || store.suspendedAt) return [];
  return auctionOptions(db, store.id, {
    q: z.string().max(100).parse(query).trim(),
  });
}
export async function create(
  _previous: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  const { user, store } = await requireStore();
  const db = getDb();
  const publication = z.uuid().safeParse(form.get("publicationId"));
  if (!publication.success) return { error: "Reload before publishing." };
  const terms = validateTerms(Object.fromEntries(form));
  if ("error" in terms) return { error: terms.error };
  if (
    !(await access(db, user.id))?.auctioneer ||
    store.suspendedAt ||
    store.sellingMode !== "online" ||
    store.state !== "open"
  )
    return { error: "Open your approved online store first." };
  if (!(await auctionOptions(db, store.id, { id: terms.listingId })).length)
    return {
      error: "That item isn't available. Check Inventory before retrying.",
    };
  if (form.get("confirmed") !== "yes")
    return { error: "Check the item, photos and amounts first." };
  let photos: ConditionPhotos;
  try {
    photos = await storeConditionPhotos(form, store.id);
  } catch (error) {
    return {
      error:
        error instanceof ImageError
          ? error.message
          : "Couldn’t upload the photos. Check your connection and try again.",
    };
  }
  let result: Awaited<ReturnType<typeof publish>>;
  try {
    result = await publish(
      db,
      user.id,
      store.id,
      Object.fromEntries(form),
      photos,
      publication.data,
    );
  } catch {
    // A lost acknowledgement may follow a committed transaction. Avoid deleting a live lot's images.
    return {
      error:
        "Could not confirm publication. Check Your auctions before retrying.",
    };
  }
  if (!("id" in result)) {
    await discardPhotos(photos);
    return { error: result.error };
  }
  redirect("/dashboard/auctions?published=" + result.id);
}
export async function resolve(form: FormData) {
  const { user } = await requireStore();
  const action = z
    .enum(["cancel", "handed", "released", "offer"])
    .parse(form.get("action"));
  const ok = await settle(getDb(), z.uuid().parse(form.get("id")), {
    owner: user.id,
    reference:
      action === "cancel" ? undefined : z.uuid().parse(form.get("reference")),
    action,
    reason: String(form.get("reason") ?? "")
      .trim()
      .slice(0, 300),
  });
  if (ok === "expired") redirect("/dashboard/auctions?expired=1");
  if (!ok)
    redirect("/dashboard/auctions?error=Check+the+auction+status+and+reason.");
  refresh();
}
