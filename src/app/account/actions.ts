"use server";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { request, sale, store, verification } from "@/db/schema";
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
import { sellerApplication, watch } from "@/db/schema";
import { bid, lots } from "@/lib/auctions";
import { decide, latestApplication } from "@/lib/access";
import { getCurrentUser, requireUser } from "@/lib/session";

export async function apply(form: FormData) {
  const u = await requireUser();
  const input = z
    .object({
      name: z.string().trim().min(1).max(80),
      region: z.string().trim().min(1).max(80),
      role: z.enum(["vendor", "auctioneer", "both"]),
      evidence: z.string().trim().min(5).max(1000),
      agree: z.literal("on"),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/account?tab=apply&invalid=1");
  const { name, region, role, evidence } = input.data;
  const last = await latestApplication(getDb(), u.id);
  if (last && Date.now() - last.createdAt.getTime() < 30000)
    redirect("/account?tab=apply&wait=1");
  await getDb()
    .insert(sellerApplication)
    .values({ name, region, role, evidence, userId: u.id })
    .onConflictDoNothing();
  redirect("/account?tab=apply");
}
export async function withdraw(form: FormData) {
  const u = await requireUser();
  await decide(getDb(), z.uuid().parse(form.get("id")), u.id, "withdrawn", "");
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
export async function place(input: unknown) {
  const u = await getCurrentUser();
  if (!u) return { error: "Sign in again to bid." };
  return bid(getDb(), u.id, input);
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
      const matches = await db
        .select({ id: request.id })
        .from(request)
        .innerJoin(store, eq(request.storeId, store.id))
        .innerJoin(sale, eq(sale.requestId, request.id))
        .where(
          and(
            guestOrder,
            eq(store.slug, slug),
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
