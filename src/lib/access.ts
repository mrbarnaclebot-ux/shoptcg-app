import { slugSchema } from "./slug";
import { eq, and, isNull, desc, sql } from "drizzle-orm";
import type { Db } from "@/db";
import {
  sellerAccess as grants,
  sellerApplication as apps,
  vendorIdentity,
  user,
  store,
} from "@/db/schema";
export async function access(db: Db, id: string) {
  const [grant] = await db.select().from(grants).where(eq(grants.userId, id));
  return grant?.vendor || grant?.auctioneer ? grant : null;
}
export async function applications(db: Db) {
  return db
    .select({
      application: apps,
      email: user.email,
      store: store.slug,
      instagram: vendorIdentity.instagram,
    })
    .from(apps)
    .innerJoin(user, eq(user.id, apps.userId))
    .leftJoin(vendorIdentity, eq(vendorIdentity.applicationId, apps.id))
    .leftJoin(store, eq(store.ownerUserId, user.id))
    .where(isNull(apps.decision))
    .orderBy(apps.createdAt)
    .limit(100);
}
export async function latestApplication(db: Db, id: string) {
  return (
    await db
      .select()
      .from(apps)
      .where(eq(apps.userId, id))
      .orderBy(desc(apps.createdAt))
      .limit(1)
  )[0];
}
export async function decide(
  db: Db,
  id: string,
  reviewer: string,
  decision: "approved" | "declined" | "changes" | "withdrawn",
  feedback: string,
) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(apps)
      .where(and(eq(apps.id, id), isNull(apps.decision)))
      .for("update");
    if (!row || (reviewer === row.userId) !== (decision === "withdrawn"))
      return false;
    if (decision === "approved") {
      const [identity] = await tx
        .select({ id: vendorIdentity.applicationId })
        .from(vendorIdentity)
        .where(eq(vendorIdentity.applicationId, id));
      if (!identity) return false;
    }
    await tx
      .update(apps)
      .set({ decision, feedback, reviewer, reviewedAt: sql`now()` })
      .where(eq(apps.id, id));
    if (decision === "approved") {
      const grant = { reviewed: true, vendor: true, auctioneer: true };
      await tx
        .insert(grants)
        .values({ userId: row.userId, ...grant })
        .onConflictDoUpdate({ target: grants.userId, set: grant });
    }
    await tx.delete(vendorIdentity).where(eq(vendorIdentity.applicationId, id));
    return true;
  });
}
export function destination(value: unknown) {
  if (typeof value === "string") {
    // Carts are stored on the buyer's device. Never forward arbitrary URL parameters.
    const storePath = /^\/([^/]+)\/(?:cart|claim\/[\da-f-]{36})$/.exec(value);
    if (storePath && slugSchema.safeParse(storePath[1]).success) return value;
  }
  return typeof value === "string" &&
    /^\/account(?:\?tab=(?:apply|bids|watchlist|orders|settings)|\/auction\/[0-9a-f-]{36})?$/.test(
      value,
    )
    ? value
    : "/dashboard";
}
