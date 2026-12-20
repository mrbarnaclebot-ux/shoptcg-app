import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { describe, test, expect, beforeAll } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import {
  auction,
  auctionAward,
  user,
  listing,
  store,
  sellerAccess,
  stockMove,
} from "@/db/schema";
import { addStore, migratedDb } from "./test-fixtures";
import { bidTerms, minor, price } from "./bid-money";
import { bid, publish, lots, settle, winnerContact } from "./auctions";
import { createStore, setSuspended, setStoreState } from "./stores";
import { addToTableSale } from "./requests";
import { listStock } from "./listings";
import { decide, access } from "./access";

test("exact minor units and limits", () => {
  expect(minor("18500.1", 2)).toBe(1850010);
  expect(minor("2.125", 3)).toBe(2125);
  expect(price({ currency: "JPY", scale: 0 }, 9200)).toBe("JPY 9,200");
  expect(minor("9.0", 0)).toBeNull();
  for (const value of ["0", "-1", "1.001", "1e4", "10000000000", "$4", "1."])
    expect(minor(value, 2)).toBeNull();
});
const photos = {
  front: { url: "data:image/webp;base64,AA==", fileId: "front-id" },
  back: { url: "data:image/webp;base64,AQ==", fileId: "back-id" },
};
const input = (listingId: string) => ({
  listingId,
  currency: "LKR",
  opening: "18000",
  increment: "500",
  delay: 0,
  minutes: 5,
});
const attempt = (id: string, amount = "18000") => ({
  id,
  amount,
  currency: "LKR",
  attempt: randomUUID(),
  terms: bidTerms,
});
async function seed(db: Db, qty = 1) {
  const owner = randomUUID().slice(0, 10),
    storeId = await addStore(db, owner);
  await db
    .update(store)
    .set({ state: "open", sellingMode: "online", openedAt: new Date() })
    .where(eq(store.id, storeId));
  await db
    .update(sellerAccess)
    .set({ auctioneer: true, reviewed: true })
    .where(eq(sellerAccess.userId, owner));
  await db.update(user).set({ emailVerified: true }).where(eq(user.id, owner));
  const buyers = [randomUUID(), randomUUID()];
  await db.insert(user).values(
    buyers.map((id) => ({
      id,
      name: "Buyer",
      email: id + "@example.test",
      emailVerified: true,
    })),
  );
  const [item] = await db
    .insert(listing)
    .values({
      storeId,
      name: "Mew",
      kind: "sealed",
      language: "en",
      qty,
      overridePrice: "10",
    })
    .returning();
  const result = await publish(db, owner, storeId, input(item.id), photos);
  if (!("id" in result)) throw Error(result.error);
  return { id: result.id, owner, buyers, storeId, item };
}
let db: Db;
beforeAll(async () => {
  db = await migratedDb();
});
test("customers cannot sell or review their own application", async () => {
  const {
    owner,
    buyers: [customer],
  } = await seed(db);
  expect(
    (await createStore(db, customer, { name: "Bad", slug: "no-way" })).ok,
  ).toBe(false);
  const [app] = await db
    .insert(schema.sellerApplication)
    .values({
      userId: customer,
      name: "Shop",
      role: "auctioneer",
      evidence: "show",
      region: "LK",
    })
    .returning();
  expect(await decide(db, app.id, customer, "approved", "")).toBe(false);
  expect(await access(db, customer)).toBeNull();
  expect(await decide(db, app.id, owner, "approved", "")).toBe(false);
  await db.insert(schema.vendorIdentity).values({
    applicationId: app.id,
    instagram: "https://www.instagram.com/cards/",
    front: "test",
    back: "test",
  });
  expect(await decide(db, app.id, owner, "approved", "")).toBe(true);
  expect(
    await db
      .select()
      .from(schema.vendorIdentity)
      .where(eq(schema.vendorIdentity.applicationId, app.id)),
  ).toHaveLength(0);
  expect(await decide(db, app.id, owner, "declined", "")).toBe(false);
  expect(await access(db, customer)).toMatchObject({
    auctioneer: true,
    vendor: true,
  });
});
test("other review decisions remove identity data without granting access", async () => {
  const {
    owner,
    buyers: [customer],
  } = await seed(db);
  for (const decision of ["changes", "declined", "withdrawn"] as const) {
    const [app] = await db
      .insert(schema.sellerApplication)
      .values({
        userId: customer,
        name: "Cards",
        role: "vendor",
        evidence: "test",
        region: "",
      })
      .returning();
    await db.insert(schema.vendorIdentity).values({
      applicationId: app.id,
      instagram: "https://www.instagram.com/cards/",
      front: "test",
      back: "test",
    });
    expect(
      await decide(
        db,
        app.id,
        decision === "withdrawn" ? customer : owner,
        decision,
        "",
      ),
    ).toBe(true);
    expect(
      await db
        .select()
        .from(schema.vendorIdentity)
        .where(eq(schema.vendorIdentity.applicationId, app.id)),
    ).toHaveLength(0);
    expect(await access(db, customer)).toBeNull();
  }
});

test("reserved inventory is exclusive and released by a pre-bid cancellation", async () => {
  const { item, id, storeId, owner } = await seed(db);
  expect(await listStock(db, storeId, { forSale: true })).toHaveLength(0);
  expect(await addToTableSale(db, storeId, item.id)).toBeNull();
  expect(
    await publish(db, owner, storeId, input(item.id), photos),
  ).toHaveProperty("error");
  await expect(
    db.update(listing).set({ qty: 0 }).where(eq(listing.id, item.id)),
  ).rejects.toThrow();
  await expect(setStoreState(db, owner, "off")).rejects.toThrow();
  expect(await settle(db, id, { owner, action: "cancel", reason: "" })).toBe(
    true,
  );
  expect(await listStock(db, storeId, { forSale: true })).toHaveLength(1);
  const [lot] = await lots(db, { id });
  expect(lot.image).toBe(photos.front.url);
  expect(lot.backImage).toBe(photos.back.url);
  expect(lot).not.toHaveProperty("frontFileId");
  expect(lot).not.toHaveProperty("backFileId");
  expect(
    await publish(db, owner, storeId, input(item.id), {
      ...photos,
      front: { url: "https://assets.tcgdex.net/stock.png", fileId: null },
    }),
  ).toHaveProperty("error");
});
test("bid rules, idempotency, privacy, award and single stock decrement", async () => {
  const {
    item,
    id,
    owner,
    buyers: [x, y],
  } = await seed(db);
  const first = attempt(id);
  expect(await bid(db, owner, first)).toHaveProperty("error");
  expect(await bid(db, x, { ...first, currency: "USD" })).toHaveProperty(
    "error",
  );
  expect(await bid(db, x, first)).toEqual({ accepted: 1 });
  expect(await bid(db, x, first)).toEqual({ accepted: 1 });
  expect(await bid(db, x, attempt(id, "19000"))).toHaveProperty("error");
  expect(await bid(db, y, attempt(id, "18499.99"))).toHaveProperty("error");
  expect(await settle(db, id, { owner, action: "cancel", reason: "" })).toBe(
    false,
  );
  await db
    .update(auction)
    .set({
      originalEnd: new Date(Date.now() + 8000),
      ends: new Date(Date.now() + 8000),
    })
    .where(eq(auction.id, id));
  expect(await bid(db, y, attempt(id, "18500"))).toEqual({ accepted: 2 });
  const [active] = await lots(db, { id, viewer: y });
  expect(active.leading).toBe(true);
  expect(active.ends.getTime() - active.now).toBeGreaterThan(25000);
  await expect(db.delete(user).where(eq(user.id, y))).rejects.toThrow();
  const past = new Date(Date.now() - 5000);
  await db
    .update(auction)
    .set({
      starts: new Date(Date.now() - 60000),
      originalEnd: past,
      ends: past,
    })
    .where(eq(auction.id, id));
  expect(await bid(db, x, attempt(id, "20000"))).toHaveProperty("error");
  expect(await settle(db, id)).toBe(true);
  expect(await settle(db, id)).toBe(false);
  expect(await winnerContact(db, x, id)).toBeUndefined();
  expect(await winnerContact(db, owner, id)).toBe(y + "@example.test");
  expect((await lots(db, { id }))[0].reference).toBeNull();
  expect(
    (await lots(db, { viewer: y, tab: "orders" }))[0].reference,
  ).toBeTruthy();
  expect(await settle(db, id, { owner, action: "handed", reason: "" })).toBe(
    true,
  );
  expect(await settle(db, id, { owner, action: "handed", reason: "" })).toBe(
    false,
  );
  expect(await winnerContact(db, owner, id)).toBeUndefined();
  const moves = await db
    .select()
    .from(stockMove)
    .where(eq(stockMove.listingId, item.id));
  expect(moves.filter((m) => m.reason === "auction_handoff")).toHaveLength(1);
  expect(
    await db.select().from(auctionAward).where(eq(auctionAward.auctionId, id)),
  ).toHaveLength(1);
});
test("a multi-copy listing is locked until handoff and only one copy leaves stock", async () => {
  const { item, buyers, owner, id, storeId } = await seed(db, 3);
  expect(await listStock(db, storeId, { forAuction: true })).toHaveLength(0);
  expect(await listStock(db, storeId, { forSale: true })).toHaveLength(0);
  expect(await bid(db, buyers[0], attempt(id))).toEqual({ accepted: 1 });
  const past = new Date(Date.now() - 1000);
  await db
    .update(auction)
    .set({
      starts: new Date(Date.now() - 60000),
      originalEnd: past,
      ends: past,
    })
    .where(eq(auction.id, id));
  expect(await settle(db, id)).toBe(true);
  expect(await settle(db, id, { owner, action: "handed", reason: "" })).toBe(
    true,
  );
  expect(await settle(db, id, { owner, action: "handed", reason: "" })).toBe(
    false,
  );
  expect(await listStock(db, storeId, { forAuction: true })).toMatchObject([
    { id: item.id, qty: 2 },
  ]);
  expect(
    await publish(db, buyers[0], storeId, input(item.id), photos),
  ).toHaveProperty("error");
});
test("a confirmation crossing the deadline reports expiration without deducting stock", async () => {
  const { owner, storeId, id, buyers } = await seed(db);
  await bid(db, buyers[0], attempt(id));
  const past = new Date(Date.now() - 1000);
  await db
    .update(auction)
    .set({
      starts: new Date(Date.now() - 60000),
      originalEnd: past,
      ends: past,
    })
    .where(eq(auction.id, id));
  await settle(db, id);
  await db
    .update(auctionAward)
    .set({ deadline: past })
    .where(eq(auctionAward.auctionId, id));
  expect(await settle(db, id, { owner, action: "handed", reason: "" })).toBe(
    "expired",
  );
  expect(await listStock(db, storeId, { forAuction: true })).toMatchObject([
    { qty: 1 },
  ]);
});
test("suspension voids pending lots permanently", async () => {
  const { storeId, id, buyers } = await seed(db);
  await bid(db, buyers[0], attempt(id));
  await setSuspended(db, storeId, true);
  await setSuspended(db, storeId, false);
  expect((await lots(db, { id }))[0].phase).toBe("cancelled");
  expect(await bid(db, buyers[1], attempt(id, "20000"))).toHaveProperty(
    "error",
  );
});
describe.runIf(Boolean(process.env.DATABASE_URL))(
  "Postgres concurrency",
  () => {
    test("only one concurrent equal bid can win", async () => {
      const client = postgres(process.env.DATABASE_URL!, {
        onnotice: () => {},
      });
      try {
        const pg = drizzle(client, { schema });
        await migrate(pg, { migrationsFolder: "drizzle" });
        const { id, buyers, owner } = await seed(pg);
        const results = await Promise.all(
          buyers.map((x) => bid(pg, x, attempt(id))),
        );
        expect(results.filter((r) => "accepted" in r)).toHaveLength(1);
        expect((await lots(pg, { id }))[0].seq).toBe(1);
        await setSuspended(pg, (await lots(pg, { id }))[0].storeId, true);
        await pg.delete(user).where(eq(user.id, owner));
      } finally {
        await client.end();
      }
    });
  },
);
