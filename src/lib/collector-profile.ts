import { and, eq, count, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { collectorProfile as profiles, auctionBid } from "@/db/schema";
import { anonymousTerms, perAuctionTerms, bidderName } from "./bid-money";
import { processImage, ImageError, MAX_IMAGE_BYTES } from "./store-image";

export async function getProfile(db: Db, id: string) {
  const [row] = await db
    .select({
      username: profiles.username,
      displayName: profiles.displayName,
      photo: profiles.photo,
      legacyLabel: profiles.legacyLabel,
    })
    .from(profiles)
    .where(eq(profiles.userId, id));
  return row ?? null;
}
export type Profile = NonNullable<Awaited<ReturnType<typeof getProfile>>>;

export async function legacyOption(
  db: Db,
  account: { id: string; email: string },
) {
  const [old] = await db
    .select({ total: count() })
    .from(auctionBid)
    .where(
      and(
        eq(auctionBid.bidder, account.id),
        inArray(auctionBid.terms, [anonymousTerms, perAuctionTerms]),
      ),
    );
  if (!old.total) return null;
  const prefix = account.email.split("@")[0].toLowerCase();
  return {
    total: old.total,
    suggestion:
      /^[a-z][a-z0-9_]{2,23}$/.test(prefix) && bidderName(prefix)
        ? prefix
        : null,
  };
}

export async function saveProfile(
  db: Db,
  account: { id: string; email: string },
  data: FormData,
) {
  const username = String(data.get("username") ?? "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  const displayName = bidderName(
    String(data.get("displayName") ?? "").slice(0, 65),
  );
  if (!displayName)
    return "Choose a name starting with a letter, 2–32 characters long, without contact details or reserved titles.";
  if (!/^[a-z][a-z0-9_]{2,23}$/.test(username) || !bidderName(username))
    return "Choose another username. Start with a letter and use 3–24 characters with up to five digits. Reserved titles are unavailable.";
  const [existing] = await db
    .select({ username: profiles.username })
    .from(profiles)
    .where(eq(profiles.userId, account.id));
  const old = existing ? null : await legacyOption(db, account);
  if (old && data.get("confirmHistory") !== username + ":" + old.total)
    return "Confirm your username for your earlier bids before saving.";
  const legacyLabel = old ? "@" + username : null;
  let photo: string | null | undefined = data.has("removePhoto")
    ? null
    : undefined;
  const file = data.get("photo");
  if (file instanceof File && file.size) {
    if (file.size > MAX_IMAGE_BYTES) return "Choose a photo up to 4 MB.";
    try {
      photo =
        "data:image/webp;base64," +
        (
          await processImage("avatar", new Uint8Array(await file.arrayBuffer()))
        ).toString("base64");
    } catch (err) {
      if (err instanceof ImageError) return err.message;
      throw err;
    }
  }
  try {
    const [row] = await db
      .insert(profiles)
      .values({ userId: account.id, username, displayName, photo, legacyLabel })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { displayName, photo },
        setWhere: eq(profiles.username, username),
      })
      .returning({ username: profiles.username });
    if (!row) return "Your username is already set. Refresh to see it.";
  } catch (err) {
    if (
      (err as { cause?: { code?: string } }).cause?.code === "23505" ||
      (err as { code?: string }).code === "23505"
    )
      return "That username is taken. Try another.";
    throw err;
  }
  return null;
}
