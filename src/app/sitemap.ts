import { and, eq, isNull, ne, sql } from "drizzle-orm";
import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getDb } from "@/db";
import { listing, store } from "@/db/schema";
import { canSellFixed, retailBlocked } from "@/lib/listings";
import { appUrl } from "@/lib/deployed";
import { storeState } from "@/lib/store-state";

// Only stores buyers can see now: a store that isn't vending is noindex.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = appUrl();
  const stores = await getDb()
    .select({ slug: store.slug })
    .from(store)
    .where(ne(storeState, "off"));
  const stock = await getDb()
    .select({ slug: store.slug, id: listing.id })
    .from(listing)
    .innerJoin(store, eq(store.id, listing.storeId))
    .where(
      and(
        ne(storeState, "off"),
        eq(listing.active, true),
        isNull(listing.removedAt),
        canSellFixed,
        sql`not ${retailBlocked}`,
      ),
    )
    .orderBy(store.slug, listing.id)
    .limit(Math.max(0, 50000 - stores.length - 3));
  return [
    { url: new URL("/", base).href },
    { url: new URL("/help", base).href },
    { url: new URL("/terms", base).href },
    ...stock.map((s) => ({
      url: new URL(`/${s.slug}/item/${s.id}`, base).href,
    })),
    ...stores.map((s) => ({ url: new URL(`/${s.slug}`, base).href })),
  ];
}
