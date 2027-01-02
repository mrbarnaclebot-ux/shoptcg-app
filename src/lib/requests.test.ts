import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { beforeAll, describe, expect, test } from "vitest";
import type { Db } from "@/db/open";
import * as schema from "@/db/schema";
import { listing, request, requestLine, store } from "@/db/schema";
import { buyerRequest, heldByListing, ownsRequest } from "@/lib/request-reads";
import {
  addToRequest,
  addToTableSale,
  cancelRequest,
  createRequest,
  declineRequest,
  extendHold,
  findFreeStock,
  shortName,
  type NewRequest,
} from "@/lib/requests";
import { getPublicStore, listPublicStock } from "@/lib/storefront";
import { addStore, migratedDb } from "@/lib/test-fixtures";

/** An open store with one custom listing at a fixed price. */
async function shop(db: Db, qty = 1, price = "10.00") {
  const storeId = await addStore(db, randomUUID().slice(0, 8));
  await db
    .update(store)
    .set({ state: "open", openedAt: new Date() })
    .where(eq(store.id, storeId));
  const [l] = await db
    .insert(listing)
    .values({
      storeId,
      kind: "raw",
      language: "en",
      name: "Mew ex",
      condition: "NM",
      qty,
      overridePrice: price,
    })
    .returning({ id: listing.id });
  return { storeId, listingId: l.id };
}

const ask = (
  s: { storeId: string; listingId: string },
  over: Partial<NewRequest> = {},
): NewRequest => ({
  storeId: s.storeId,
  lines: [{ listingId: s.listingId, qty: 1 }],
  buyerName: "Maya Robinson",
  buyerEmail: "maya@example.test",
  promo: false,
  sessionId: randomUUID(),
  ipHash: null,
  holdMs: 15 * 60_000,
  ...over,
});

const errorText = (err: unknown) => {
  const e = err as { message?: string; cause?: { message?: string } };
  return `${e.message} ${e.cause?.message ?? ""}`;
};

function suite(name: string, open: () => Promise<Db>) {
  describe(name, () => {
    let db: Db;
    beforeAll(async () => {
      db = await open();
    });

    test("checkout rejects stale choices and freezes transfer instructions", async () => {
      const s = await shop(db);
      await db
        .update(store)
        .set({
          sellingMode: "online",
          offerPickup: true,
          offerDelivery: false,
          acceptTransfer: true,
          acceptCash: false,
          bankDetails: "Account A",
        })
        .where(eq(store.id, s.storeId));
      const input = ask(s, {
        holdMs: null,
        checkout: {
          fulfil: "pickup",
          payWith: "transfer",
          buyerPhone: null,
          deliveryAddress: null,
        },
      });
      for (const change of [
        { fulfil: "delivery" as const },
        { payWith: "cash" as const },
      ]) {
        expect(
          await createRequest(db, {
            ...input,
            checkout: { ...input.checkout!, ...change },
          }),
        ).toEqual({ ok: false, optionsChanged: true });
      }
      const result = await createRequest(db, input);
      if (!result.ok) throw Error("order failed");
      await db
        .update(store)
        .set({ bankDetails: "Account B" })
        .where(eq(store.id, s.storeId));
      expect(await buyerRequest(db, result.id, input.sessionId)).toMatchObject({
        bankDetails: "Account A",
      });
      expect(await ownsRequest(db, s.storeId, result.id, input.sessionId)).toBe(
        true,
      );
      expect(
        await ownsRequest(db, randomUUID(), result.id, input.sessionId),
      ).toBe(false);
      expect(await ownsRequest(db, s.storeId, result.id, "someone else")).toBe(
        false,
      );
      expect(await buyerRequest(db, result.id, "someone else")).toBeNull();
    });

    test("two buyers race for the last copy: exactly one hold succeeds", async () => {
      const s = await shop(db);
      const results = await Promise.all([
        createRequest(db, ask(s)),
        createRequest(db, ask(s)),
      ]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.find((r) => !r.ok)).toEqual({
        ok: false,
        taken: [s.listingId],
      });
      const held = await heldByListing(db, s.storeId);
      expect(held.get(s.listingId)?.qty).toBe(1);
    });

    test("a burst from one phone can't get past the limits", async () => {
      const s = await shop(db, 20);
      const sessionId = randomUUID();
      const results = await Promise.all(
        [1, 2, 3, 4, 5].map((qty) =>
          createRequest(
            db,
            ask(s, { sessionId, lines: [{ listingId: s.listingId, qty }] }),
          ),
        ),
      );
      expect(results.filter((r) => r.ok)).toHaveLength(2);
      expect(results.filter((r) => !r.ok)).toEqual(
        Array(3).fill({ ok: false, limited: true }),
      );
    });

    test("resending the same list returns the same request, even on the last copy", async () => {
      const s = await shop(db);
      const sessionId = randomUUID();
      const first = await createRequest(db, ask(s, { sessionId }));
      const again = await createRequest(db, ask(s, { sessionId }));
      expect(first.ok && again.ok && again.retry).toBe(true);
      expect(first.ok && again.ok && again.id === first.id).toBe(true);
      const held = await heldByListing(db, s.storeId);
      expect(held.get(s.listingId)?.qty).toBe(1);
    });

    test("the trigger refuses a line that would overdraw stock", async () => {
      const s = await shop(db, 1);
      const r = await createRequest(db, ask(s));
      if (!r.ok) throw new Error("first hold failed");
      const [other] = await db
        .insert(request)
        .values({
          storeId: s.storeId,
          code: "ZZZZ",
          termsVersion: "t",
          sessionId: "x",
          expiresAt: sql`now() + interval '15 minutes'`,
        })
        .returning({ id: request.id });
      const insert = db.insert(requestLine).values({
        requestId: other.id,
        listingId: s.listingId,
        qty: 1,
        quotedPrice: "1",
      });
      await expect(insert.then(() => "")).rejects.toSatisfy((e) =>
        errorText(e).includes("hold_exceeds_stock"),
      );
    });
  });
}

suite("PGlite", migratedDb);

// CI sets DATABASE_URL to a real Postgres, where the two sends truly overlap.
const url = process.env.DATABASE_URL;
describe.runIf(Boolean(url))("Postgres", () => {
  suite("concurrent", async () => {
    const db = drizzle(postgres(url!, { max: 4, onnotice: () => {} }), {
      schema,
    });
    await migrate(db, { migrationsFolder: "drizzle" });
    return db as unknown as Db;
  });
});

test("online retries and the open order limit link back without silently discarding changes", async () => {
  const db = await migratedDb();
  const s = await shop(db, 8);
  const sessionId = randomUUID();
  const order = ask(s, { holdMs: null, sessionId });
  expect(await createRequest(db, order)).toEqual({ ok: false, closed: true });
  await db
    .update(store)
    .set({ sellingMode: "online" })
    .where(eq(store.id, s.storeId));
  expect(await createRequest(db, ask(s))).toEqual({ ok: false, closed: true });
  const first = await createRequest(db, order);
  if (!first.ok) throw Error("order was blocked");
  expect(await addToRequest(db, s.storeId, first.id, s.listingId)).toBe(false);
  expect(
    await createRequest(db, { ...order, buyerEmail: "other@example.test" }),
  ).toEqual({
    ok: false,
    duplicate: true,
    reservations: [{ id: first.id, code: first.code }],
  });
  const send = (qty: number) =>
    createRequest(db, { ...order, lines: [{ listingId: s.listingId, qty }] });
  expect((await send(2)).ok).toBe(true);
  expect(await send(3)).toMatchObject({
    ok: false,
    duplicate: false,
    reservations: [expect.anything(), expect.anything()],
  });
  expect(await cancelRequest(db, sessionId, first.id)).toBe(true);
  expect((await send(3)).ok).toBe(true);
});

test("prices are recomputed server side and taken lines are reported", async () => {
  const db = await migratedDb();
  const s = await shop(db, 2, "42.00");
  const r = await createRequest(
    db,
    ask(s, { lines: [{ listingId: s.listingId, qty: 2 }] }),
  );
  expect(r).toMatchObject({ ok: true, items: 2, total: 84 });
  const missing = randomUUID();
  const again = await createRequest(
    db,
    ask(s, {
      lines: [
        { listingId: s.listingId, qty: 1 },
        { listingId: missing, qty: 1 },
      ],
    }),
  );
  expect(again).toEqual({ ok: false, taken: [s.listingId, missing] });
});

test.each([
  ["paused", { state: "paused" as const }],
  [
    "paused for a while",
    {
      state: "paused" as const,
      pausedUntil: sql`now() + interval '15 minutes'`,
    },
  ],
  ["not vending", { state: "off" as const }],
  [
    "left open past 14 hours",
    { state: "open" as const, openedAt: sql`now() - interval '15 hours'` },
  ],
])(
  "a %s store takes no requests, but a test request still works",
  async (_, set) => {
    const db = await migratedDb();
    const s = await shop(db);
    await db.update(store).set(set).where(eq(store.id, s.storeId));
    expect(await createRequest(db, ask(s))).toEqual({
      ok: false,
      closed: true,
    });
    expect((await createRequest(db, ask(s, { isTest: true }))).ok).toBe(true);
  },
);

test("a timed pause that ran out takes requests again", async () => {
  const db = await migratedDb();
  const s = await shop(db);
  await db
    .update(store)
    .set({ state: "paused", pausedUntil: sql`now() - interval '1 second'` })
    .where(eq(store.id, s.storeId));
  expect((await createRequest(db, ask(s))).ok).toBe(true);
});

test("available is qty minus active holds and never below zero", async () => {
  const db = await migratedDb();
  const s = await shop(db, 3);
  await createRequest(
    db,
    ask(s, { lines: [{ listingId: s.listingId, qty: 2 }] }),
  );
  const pub = (await getPublicStore(
    db,
    (await db.select().from(store).where(eq(store.id, s.storeId)))[0].slug,
  ))!;
  expect((await listPublicStock(db, pub))[0]).toMatchObject({
    qty: 3,
    available: 1,
  });
  // Physical stock wins: the vendor may count fewer than are held.
  await db.update(listing).set({ qty: 1 }).where(eq(listing.id, s.listingId));
  const [it] = await listPublicStock(db, pub);
  expect(it).toMatchObject({ qty: 1, available: 0 });
  expect(it.holdMin).toBe(15);
});

test("decline and cancel release the hold and are scoped to their owner", async () => {
  const db = await migratedDb();
  const s = await shop(db, 1);
  const a = ask(s);
  const r = await createRequest(db, a);
  if (!r.ok) throw new Error("hold failed");
  const other = await shop(db);
  expect(await declineRequest(db, other.storeId, r.id)).toBe(false);
  expect(await cancelRequest(db, "someone-else", r.id)).toBe(false);
  expect(await buyerRequest(db, r.id, "someone-else")).toBeNull();
  expect(await declineRequest(db, s.storeId, r.id)).toBe(true);
  expect((await heldByListing(db, s.storeId)).size).toBe(0);
  expect((await buyerRequest(db, r.id, a.sessionId))?.status).toBe("declined");
  expect(await cancelRequest(db, a.sessionId, r.id)).toBe(false);
});

test("+15 min pushes a buyer's hold back, an hour at most, pending only", async () => {
  const db = await migratedDb();
  const s = await shop(db, 2);
  const r = await createRequest(db, ask(s));
  if (!r.ok) throw new Error("hold failed");
  const ends = async (id: string) =>
    (await db.select().from(request).where(eq(request.id, id)))[0].expiresAt;
  const first = await ends(r.id);
  // Not another store's to push.
  expect(await extendHold(db, (await shop(db)).storeId, r.id)).toBeNull();
  for (let i = 1; i <= 4; i++) {
    const to = await extendHold(db, s.storeId, r.id);
    expect(to!.getTime() - first!.getTime()).toBe(i * 15 * 60_000);
  }
  // A fifth would pass the hour.
  expect(await extendHold(db, s.storeId, r.id)).toBeNull();
  expect((await ends(r.id))!.getTime() - first!.getTime()).toBe(60 * 60_000);

  // A lapsed hold, a declined request and a table sale don't move.
  const late = await createRequest(db, ask(s));
  if (!late.ok) throw new Error("hold failed");
  await db
    .update(request)
    .set({
      createdAt: sql`now() - interval '1 hour'`,
      expiresAt: sql`now() - interval '1 second'`,
    })
    .where(eq(request.id, late.id));
  expect(await extendHold(db, s.storeId, late.id)).toBeNull();
  const gone = await createRequest(db, ask(s));
  if (!gone.ok) throw new Error("hold failed");
  await declineRequest(db, s.storeId, gone.id);
  expect(await extendHold(db, s.storeId, gone.id)).toBeNull();
  const table = await addToTableSale(db, s.storeId, s.listingId);
  expect(await extendHold(db, s.storeId, table!)).toBeNull();
  // The database refuses past the cap whatever the code does.
  await expect(
    db.update(request).set({ holdAddedMin: 75 }).where(eq(request.id, r.id)),
  ).rejects.toThrow();
});

test("Add item holds one more at the table, only from what's free", async () => {
  const db = await migratedDb();
  const s = await shop(db, 2);
  const [pika] = await db
    .insert(listing)
    .values({
      storeId: s.storeId,
      kind: "raw",
      language: "en",
      name: "Pikachu",
      condition: "NM",
      qty: 1,
      overridePrice: "4.00",
    })
    .returning({ id: listing.id });
  const r = await createRequest(db, ask(s));
  if (!r.ok) throw new Error("hold failed");
  const linesOf = async (id: string) =>
    (
      await db
        .select({ id: requestLine.listingId, qty: requestLine.qty })
        .from(requestLine)
        .where(eq(requestLine.requestId, id))
    ).sort((a, b) => a.qty - b.qty);

  // The picker shows what's free: one Mew (the other is held) and the Pikachu.
  expect(await findFreeStock(db, s.storeId, "mew")).toEqual([
    expect.objectContaining({ id: s.listingId, note: "1 free · $10.00" }),
  ]);
  // A new line, then one more of the line the buyer asked for.
  expect(await addToRequest(db, s.storeId, r.id, pika.id)).toBe(true);
  expect(await addToRequest(db, s.storeId, r.id, s.listingId)).toBe(true);
  expect(await linesOf(r.id)).toEqual([
    { id: pika.id, qty: 1 },
    { id: s.listingId, qty: 2 },
  ]);
  // Nothing left free: no more, and the picker leaves them out.
  expect(await addToRequest(db, s.storeId, r.id, pika.id)).toBe(false);
  expect(await findFreeStock(db, s.storeId, "mew")).toEqual([]);
  const other = await createRequest(db, ask(s));
  expect(other).toEqual({ ok: false, taken: [s.listingId] });

  // Not another store's, a declined request or a test.
  const rival = await shop(db);
  expect(await addToRequest(db, rival.storeId, r.id, pika.id)).toBe(false);
  expect(await addToRequest(db, s.storeId, r.id, rival.listingId)).toBe(false);
  const test = await createRequest(
    db,
    ask(rival, { isTest: true, sessionId: randomUUID() }),
  );
  if (!test.ok) throw new Error("hold failed");
  expect(await addToRequest(db, rival.storeId, test.id, rival.listingId)).toBe(
    false,
  );
  await declineRequest(db, s.storeId, r.id);
  await db.update(listing).set({ qty: 5 }).where(eq(listing.id, pika.id));
  expect(await addToRequest(db, s.storeId, r.id, pika.id)).toBe(false);
});

test("shortName keeps a first name and an initial", () => {
  expect(shortName(" maya  robinson ")).toBe("maya R.");
  expect(shortName("Cher")).toBe("Cher");
});
