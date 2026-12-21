"use server";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import {
  auctionPreference,
  request,
  sale,
  store,
  verification,
} from "@/db/schema";
import {
  allowMagicLink,
  allowPasswordTry,
  clientIp,
} from "@/lib/sign-in-limit";
import { sendOrderLink, outboxPath } from "@/lib/email";
import { gt, isNull, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { sellerApplication, vendorIdentity, watch } from "@/db/schema";
import { instagramLink, normalizeId, sealId } from "@/lib/vendor-kyc";
import { addressHash } from "@/app/[slug]/address-hash";
import { bid, lots, respondOffer } from "@/lib/auctions";
import { access, decide, latestApplication } from "@/lib/access";
import { getCurrentUser, requireUser } from "@/lib/session";
import { movedSlug } from "@/lib/stores";

export async function apply(
  _previous: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  const u = await requireUser();
  const instagram = instagramLink(form.get("instagram"));
  if (!instagram)
    return { error: "Enter a valid HTTPS Instagram profile link." };
  const db = getDb();
  const grant = await access(db, u.id);
  if (grant?.reviewed) redirect("/account?tab=apply");
  const last = await latestApplication(db, u.id);
  if (last && !last.decision) redirect("/account?tab=apply");
  if (last && Date.now() - last.createdAt.getTime() < 30000)
    return { error: "Wait 30 seconds before submitting again." };
  let front: string, back: string;
  try {
    const images = await Promise.all([
      normalizeId(form.get("front")),
      normalizeId(form.get("back")),
    ]);
    [front, back] = images.map(sealId);
  } catch {
    return {
      error: "Choose two readable JPEG, PNG or WebP images, up to 2 MB each.",
    };
  }
  try {
    await db.transaction(async (tx) => {
      const [application] = await tx
        .insert(sellerApplication)
        .values({
          userId: u.id,
          role: "vendor",
          name: instagram.split("/")[3],
          region: "",
          evidence: "Instagram verification",
        })
        .onConflictDoNothing()
        .returning({ id: sellerApplication.id });
      if (application)
        await tx
          .insert(vendorIdentity)
          .values({ applicationId: application.id, instagram, front, back });
    });
  } catch {
    return {
      error:
        "We couldn’t confirm the submission. Check your application status before trying again.",
    };
  }
  redirect("/account?tab=apply");
}
export async function withdraw(form: FormData) {
  const u = await requireUser();
  await decide(getDb(), z.uuid().parse(form.get("id")), u.id, "withdrawn", "");
  refresh();
}
export async function saveAlerts(push: boolean, email: boolean) {
  const u = await getCurrentUser();
  if (!u || typeof push !== "boolean" || typeof email !== "boolean")
    throw Error("Invalid settings");
  await getDb()
    .insert(auctionPreference)
    .values({ userId: u.id, push, email })
    .onConflictDoUpdate({
      target: auctionPreference.userId,
      set: { push, email },
    });
  refresh();
}
export async function follow(id: string, save: boolean) {
  const u = await getCurrentUser();
  if (!u)
    redirect(
      "/join?next=" +
        encodeURIComponent("/account/auction/" + z.uuid().parse(id)),
    );
  if (!z.uuid().safeParse(id).success || typeof save !== "boolean")
    return false;
  if (save) {
    if (!(await lots(getDb(), { id })).length) return false;
    await getDb()
      .insert(watch)
      .values({ userId: u.id, auctionId: id })
      .onConflictDoNothing();
  } else
    await getDb()
      .delete(watch)
      .where(and(eq(watch.userId, u.id), eq(watch.auctionId, id)));
  return true;
}
export async function offerReply(id: string, accept: boolean) {
  const u = await getCurrentUser();
  if (!u || !z.uuid().safeParse(id).success || typeof accept !== "boolean")
    return false;
  return respondOffer(getDb(), id, u.id, accept);
}
// Bound failed attempts before opening a transaction. Successful bids also have a database cooldown.
const bursts = new Map<string, { until: number; n: number }>();
function exceeded(key: string, max: number) {
  const now = Date.now();
  if (bursts.size > 2000)
    for (const [k, v] of bursts) if (v.until <= now) bursts.delete(k);
  let entry = bursts.get(key);
  if (!entry || entry.until <= now) {
    entry = { until: now + 10000, n: 0 };
    bursts.set(key, entry);
  }
  return ++entry.n > max;
}
export async function place(input: unknown) {
  const u = await getCurrentUser();
  if (!u) return { error: "Sign in again to bid." };
  const network = await addressHash();
  if (exceeded("u:" + u.id, 15) || (network && exceeded("ip:" + network, 120)))
    return { error: "Too many attempts. Wait 10 seconds and try again." };
  return bid(getDb(), u.id, input, network);
}
function proof(id: string, email: string, code: string) {
  return (
    "order-proof:" +
    createHash("sha256")
      .update(JSON.stringify([id, email, code]))
      .digest("hex")
  );
}
const guestOrder = and(
  isNull(request.buyerUserId),
  eq(request.isTest, false),
  eq(request.walkUp, false),
  eq(request.status, "confirmed"),
  sql`${request.sessionId} ~ '^[0-9a-f]{32}$'`,
);
export async function requestProof(form: FormData) {
  const u = await requireUser(),
    db = getDb();
  const slug = String(form.get("store") ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 40);
  const receipt = String(form.get("receipt") ?? "")
    .trim()
    .slice(0, 80);
  const ip = outboxPath(process.env) ? null : clientIp(await headers());
  if (await allowMagicLink(db, u.email, ip)) {
    after(async () => {
      const currentSlug = (await movedSlug(db, slug)) ?? slug;
      const matches = await db
        .select({ id: request.id })
        .from(request)
        .innerJoin(store, eq(request.storeId, store.id))
        .innerJoin(sale, eq(sale.requestId, request.id))
        .where(
          and(
            guestOrder,
            eq(store.slug, currentSlug),
            eq(sale.receiptNo, receipt),
            eq(sale.buyerEmail, u.email),
          ),
        )
        .limit(2);
      if (matches.length !== 1) return;
      const code = randomBytes(8).toString("hex");
      await db.insert(verification).values({
        id: randomUUID(),
        identifier: proof(u.id, u.email, code),
        value: matches[0].id,
        expiresAt: new Date(Date.now() + 900000),
      });
      await sendOrderLink(u.email, code);
    });
  }
  redirect("/account?tab=orders&link=sent");
}
export async function linkOrder(form: FormData) {
  const u = await requireUser(),
    db = getDb();
  const ip = outboxPath(process.env) ? null : clientIp(await headers());
  const code = String(form.get("code") ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 32);
  if (!(await allowPasswordTry(db, u.email, ip)))
    redirect("/account?tab=orders&link=limited");
  const linked = await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(verification)
      .where(
        and(
          eq(verification.identifier, proof(u.id, u.email, code)),
          gt(verification.expiresAt, new Date()),
        ),
      )
      .returning();
    if (!row) return false;
    const changed = await tx
      .update(request)
      .set({ buyerUserId: u.id, sessionId: "account:" + u.id })
      .where(and(guestOrder, eq(request.id, row.value)))
      .returning({ id: request.id });
    return changed.length === 1;
  });
  redirect("/account?tab=orders&link=" + (linked ? "done" : "invalid"));
}
