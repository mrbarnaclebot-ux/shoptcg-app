import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  max,
  sql,
} from "drizzle-orm";
import type { Db } from "@/db/open";
import {
  catalogItem,
  listing,
  pricePoint,
  store,
  sellerAccess,
} from "@/db/schema";
import { altPrice } from "@/lib/fx";
import {
  countStock,
  retailBlocked,
  canSellFixed,
  listStock,
  type StockRow,
} from "@/lib/listings";
import { heldByListing, type Held } from "@/lib/request-reads";
import { ownPhotoUrl, safeImageUrl } from "@/lib/pricing/images";
import { changesInMs, resumesInMin, storeState } from "@/lib/store-state";
import { auction } from "@/db/schema";
import {
  activePromotion,
  salePrice,
  underMarket,
  vendorPrice,
} from "@/lib/vendor-price";

// Everything here is read by buyers with no session. The store id from the
// slug lookup is in every where clause, so ids from other stores match nothing.

export type PublicStore = NonNullable<
  Awaited<ReturnType<typeof getPublicStore>>
>;

export async function getPublicStore(db: Db, slug: string) {
  const [row] = await db
    .select({
      id: store.id,
      slug: store.slug,
      name: store.name,
      verified: sql<boolean>`${store.suspendedAt} is null and exists (
        select 1 from ${sellerAccess} where ${sellerAccess.userId} = ${store.ownerUserId}
        and ${sellerAccess.reviewed} and (${sellerAccess.vendor} or ${sellerAccess.auctioneer})
      )`,
      bannerUrl: store.bannerUrl,
      avatarUrl: store.avatarUrl,
      state: storeState,
      resumesInMin,
      changesInMs,
      tableLabel: store.tableLabel,
      sellingMode: store.sellingMode,
      secondCurrency: store.secondCurrency,
      fxRate: store.fxRate,
      nfcEnabled: store.nfcEnabled,
      priceRulePct: store.priceRulePct,
      promotionPct: store.promotionPct,
      promotionEnds: store.promotionEnds,
      promotionPaused: store.promotionPaused,
      rounding: store.rounding,
      offerDelivery: store.offerDelivery,
      offerPickup: store.offerPickup,
      acceptCash: store.acceptCash,
      acceptTransfer: store.acceptTransfer,
      checkoutNote: store.checkoutNote,
      // Online sales are settled in WhatsApp; a table store talks in person.
      whatsapp: sql<
        string | null
      >`case when ${store.sellingMode} = 'online' then ${store.whatsapp} end`,
    })
    .from(store)
    .where(eq(store.slug, slug));
  if (!row) return null;
  const fxRate = row.fxRate === null ? null : Number(row.fxRate);
  return {
    ...row,
    promotionPct: activePromotion(row),
    changesInMs:
      activePromotion(row) && row.promotionEnds
        ? Math.min(
            row.changesInMs ?? Infinity,
            Math.max(1, +row.promotionEnds - Date.now()),
          )
        : row.changesInMs,
    isOpen: row.state === "open",
    fxRate,
    rounding: Number(row.rounding),
  };
}

export type Sort = "price-desc" | "price-asc" | "name" | "new";

export type PublicFilter = {
  view?: "sale" | "auctions";
  lotSort?: "new" | "count" | "opening";
  lotPage?: number;
  item?: string;
  type?: "raw" | "graded" | "sealed" | "other";
  langs?: ("en" | "ja" | "zh")[];
  q?: string;
  sort?: Sort;
  /** 1-based, PAGE_ROWS a page. */
  page?: number;
};

const NEW_MS = 7 * 24 * 60 * 60 * 1000;

function toPublic(s: PublicStore, held: Held) {
  return (r: StockRow) => {
    const base = vendorPrice(
      r.market,
      s.priceRulePct,
      s.rounding,
      r.overridePrice,
    );
    const hold = held.get(r.id);
    const price = salePrice(
      base,
      r.qty - r.auctionQty > (hold?.qty ?? 0) ? s.promotionPct : null,
    );
    return {
      id: r.id,
      catalogItemId: r.catalogItemId,
      name: r.name,
      setName: r.setName,
      number: r.number,
      kind: r.kind,
      language: r.language,
      condition: r.condition,
      grader: r.grader,
      grade: r.grade,
      imageUrl: safeImageUrl(r.imageUrl) ?? ownPhotoUrl(r.imageUrl),
      market: r.market,
      // A played single's market is this share of it; buyers compare with it.
      nmMarket: r.nmMarket,
      // The day that market price is from.
      asOf: r.asOf,
      // Played singles are priced off Near Mint; the chart scales by this.
      conditionPct: r.conditionPct,
      price,
      originalPrice: base !== price ? base : null,
      alt: altPrice(price, s.fxRate),
      underPct: underMarket(price, r.market),
      qty: r.qty - r.auctionQty,
      auctionQty: r.auctionQty,
      // Listed in the last week: the tile flags it, the header counts them.
      isNew: +r.createdAt > Date.now() - NEW_MS,
      available: Math.max(0, r.qty - r.auctionQty - (hold?.qty ?? 0)),
      // Whole minutes until the hold lapses, at least 1; null when not held.
      holdMin: hold?.endsAt
        ? Math.max(1, Math.ceil((+hold.endsAt - Date.now()) / 60_000))
        : null,
    };
  };
}

export type PublicItem = ReturnType<ReturnType<typeof toPublic>>;

// Sorted in SQL, so the order holds from one page to the next.
const stockFilter = (f: PublicFilter) => ({
  kind: f.type,
  languages: f.langs,
  q: f.q,
  forSale: true as const,
});

/** One page of active stock as buyers see it: priced, filtered, sold out last. */
export async function listPublicStock(
  db: Db,
  s: PublicStore,
  f: PublicFilter = {},
) {
  const [rows, held] = await Promise.all([
    listStock(db, s.id, {
      ...stockFilter(f),
      sort: f.sort ?? "price-desc",
      soldOutLast: true,
      page: f.page,
    }),
    heldByListing(db, s.id),
  ]);
  return rows.map(toPublic(s, held));
}

/** Every item listPublicStock pages through for this filter. */
export const countPublicStock = (db: Db, s: PublicStore, f: PublicFilter) =>
  countStock(db, s.id, stockFilter(f));

/** Header numbers: active items, those listed this week, and the newest market price date. */
export async function storeSummary(db: Db, storeId: string) {
  const active = and(
    eq(listing.storeId, storeId),
    eq(listing.active, true),
    isNull(listing.removedAt),
    sql`not ${retailBlocked}`,
    canSellFixed,
  );
  const [[{ items, fresh }], [{ updatedOn }]] = await Promise.all([
    db
      .select({
        items: count(),
        fresh: count(
          sql`case when ${listing.createdAt} > now() - interval '7 days' and ${listing.qty} > 0 then 1 end`,
        ),
      })
      .from(listing)
      .where(active),
    db
      .select({ updatedOn: max(pricePoint.date) })
      .from(pricePoint)
      .where(
        inArray(
          pricePoint.catalogItemId,
          db.select({ id: listing.catalogItemId }).from(listing).where(active),
        ),
      ),
  ]);
  return { items, fresh, updatedOn };
}

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * What the proxy found missing, for the 404 page to say: "store", or
 * "item <slug>" and the like inside a store that exists.
 */
export const MISSING_HEADER = "x-tcgmart-missing";
export type Missing = "store" | "item" | "claim" | "request";

/** One active listing of this store, or null (bad id, hidden, other store). */
export async function getPublicItem(db: Db, s: PublicStore, id: string) {
  if (!UUID.test(id)) return null;
  const [rows, held] = await Promise.all([
    listStock(db, s.id, { id, forSale: true }),
    heldByListing(db, s.id, [id]),
  ]);
  return rows[0] ? toPublic(s, held)(rows[0]) : null;
}

/** A public auction may replace a visible listing. Never resolve a hidden listing or another store's link. */
export async function publicAuctionForItem(
  db: Db,
  storeId: string,
  id: string,
) {
  if (!UUID.test(id)) return null;
  const rows = await db
    .select({ id: auction.id })
    .from(auction)
    .innerJoin(listing, eq(auction.listingId, listing.id))
    .innerJoin(store, eq(store.id, auction.storeId))
    .innerJoin(sellerAccess, eq(sellerAccess.userId, store.ownerUserId))
    .where(
      and(
        eq(auction.listingId, id),
        eq(auction.storeId, storeId),
        eq(listing.storeId, storeId),
        eq(listing.active, true),
        isNull(listing.removedAt),
        isNull(store.suspendedAt),
        eq(sellerAccess.vendor, true),
        eq(sellerAccess.auctioneer, true),
        // Match the reservation through winner pickup and any runner-up offer.
        isNull(auction.released),
      ),
    )
    .limit(2);
  return rows.length > 1 ? "multiple" : (rows[0]?.id ?? null);
}

/** Whether this store shows this listing: what getPublicItem finds, for the proxy's 404. */
export async function publicItemExists(db: Db, storeId: string, id: string) {
  if (!UUID.test(id)) return false;
  const [row] = await db
    .select({ id: listing.id })
    .from(listing)
    .where(
      and(
        eq(listing.id, id),
        eq(listing.storeId, storeId),
        eq(listing.active, true),
        isNull(listing.removedAt),
        sql`not ${retailBlocked}`,
        canSellFixed,
      ),
    )
    .limit(1);
  return Boolean(row);
}

/** Of these ids on a buyer's cart, the ones the vendor removed, with their names. */
export async function removedItems(db: Db, storeId: string, ids: string[]) {
  const ok = ids.filter((id) => UUID.test(id));
  if (!ok.length) return [];
  return db
    .select({
      id: listing.id,
      name: sql<string>`coalesce(${listing.name}, ${catalogItem.name})`,
    })
    .from(listing)
    .leftJoin(catalogItem, eq(catalogItem.id, listing.catalogItemId))
    .where(
      and(
        eq(listing.storeId, storeId),
        inArray(listing.id, ok),
        isNotNull(listing.removedAt),
      ),
    );
}

/** These listings as buyers see them, for the list review. */
export async function getPublicItems(db: Db, s: PublicStore, ids: string[]) {
  const ok = ids.filter((id) => UUID.test(id)).slice(0, 30);
  if (!ok.length) return [];
  const [rows, held] = await Promise.all([
    listStock(db, s.id, { ids: ok, forSale: true }),
    heldByListing(db, s.id, ok),
  ]);
  return rows.map(toPublic(s, held));
}

/** Daily market points for the chart, oldest first. */
export async function historyPoints(
  db: Db,
  catalogItemId: string,
  days: number,
  today: string,
) {
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const rows = await db
    .select({ date: pricePoint.date, market: pricePoint.marketUsd })
    .from(pricePoint)
    .where(
      and(
        eq(pricePoint.catalogItemId, catalogItemId),
        gte(pricePoint.date, from),
      ),
    )
    .orderBy(asc(pricePoint.date));
  // ponytail: two sources on one day both plot; pick one if a second provider lands.
  return rows.map((r) => ({ date: r.date, market: Number(r.market) }));
}

/** Days in the last month with market sales, newest first: date, copies, price. */
export async function recentSales(
  db: Db,
  catalogItemId: string,
  today: string,
) {
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - 30 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const rows = await db
    .select({
      date: pricePoint.date,
      sales: pricePoint.sales,
      market: pricePoint.marketUsd,
    })
    .from(pricePoint)
    .where(
      and(
        eq(pricePoint.catalogItemId, catalogItemId),
        gte(pricePoint.date, from),
        gt(pricePoint.sales, 0),
      ),
    )
    .orderBy(desc(pricePoint.date))
    .limit(10);
  return rows.map((r) => ({
    date: r.date,
    sales: r.sales!,
    market: Number(r.market),
  }));
}
