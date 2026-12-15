import { and, countDistinct, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/open";
import { listing, visit, weeklyNote, type WeeklyNoteBody } from "@/db/schema";
import { aiEnabled, askJson } from "@/lib/ai";
import { listStock, MAX_ACTIVE_LISTINGS, stockValue } from "@/lib/listings";
import { addDays, localDate, salesReport } from "@/lib/reports";
import { vendorPrice } from "@/lib/vendor-price";

// The dashboard's note on last week. Every figure is worked out here in SQL
// and code; the model is only asked to put them in words and point at what to
// do. Written once per store per week, the first time the dashboard asks.

const AGING_DAYS = 30;
/** A fixed price this far over market is worth a second look. */
const OVER_MARKET = 1.15;
/** A failed write (no credit, timeout) isn't retried on every load. */
const RETRY_MS = 60 * 60 * 1000;
const tried = new Map<string, number>();

/** Monday to Sunday of the week before the one `today` is in. */
export function lastWeek(today: string) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const monday = addDays(today, -((weekday + 6) % 7));
  return { from: addDays(monday, -7), to: addDays(monday, -1) };
}

type Store = {
  id: string;
  createdAt: Date;
  priceRulePct: number;
  rounding: string | number;
};

const usd = (n: number) => `US$${n.toFixed(2)}`;

/** Between midnight on `from` and midnight after `to`, in the seller's zone. */
const inWeek = (
  col: typeof visit.firstSeen | typeof listing.createdAt,
  r: { from: string; to: string },
  timeZone: string,
) =>
  sql`${col} >= (${r.from}::date)::timestamp at time zone ${timeZone} and ${col} < (${r.to}::date + 1)::timestamp at time zone ${timeZone}`;

/** What the note may say: plain figures, already worked out. */
export async function weekFacts(
  db: Db,
  s: Store,
  r: { from: string; to: string },
  timeZone: string,
) {
  const prev = { from: addDays(r.from, -7), to: addDays(r.to, -7) };
  const [week, before, stock, value, [visits], [added]] = await Promise.all([
    salesReport(db, s.id, r),
    salesReport(db, s.id, prev),
    // Every listing a store may have, so counts and "oldest" are whole.
    listStock(db, s.id, { inStock: true, limit: MAX_ACTIVE_LISTINGS }),
    stockValue(db, s.id),
    db
      .select({ n: countDistinct(visit.deviceId) })
      .from(visit)
      .where(
        and(eq(visit.storeId, s.id), inWeek(visit.firstSeen, r, timeZone)),
      ),
    db
      .select({ n: count() })
      .from(listing)
      .where(
        and(eq(listing.storeId, s.id), inWeek(listing.createdAt, r, timeZone)),
      ),
  ]);
  const priced = stock.map((it) => ({
    ...it,
    price: vendorPrice(
      it.market,
      s.priceRulePct,
      Number(s.rounding),
      it.overridePrice,
    ),
  }));
  const agingCutoff = Date.now() - AGING_DAYS * 86_400_000;
  const aging = priced
    .filter((it) => +it.createdAt < agingCutoff)
    .sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
  const over = priced
    .filter(
      (it) =>
        it.overridePrice !== null &&
        it.market &&
        it.overridePrice > it.market * OVER_MARKET,
    )
    .map((it) => ({
      name: it.name,
      price: usd(it.overridePrice!),
      market: usd(it.market!),
      overPct: Math.round((it.overridePrice! / it.market! - 1) * 100),
    }))
    .sort((a, b) => b.overPct - a.overPct);
  return {
    week: `${r.from} to ${r.to}`,
    sales: {
      count: week.summary.sales,
      takings: usd(Number(week.summary.revenue)),
      itemsSold: week.summary.items,
      weekBefore: {
        count: before.summary.sales,
        takings: usd(Number(before.summary.revenue)),
      },
      bestSellers: week.bestSellers.slice(0, 3).map((b) => ({
        name: b.name,
        qty: b.qty,
        takings: usd(Number(b.revenue)),
      })),
    },
    storeVisitors: visits.n,
    itemsListed: added.n,
    stock: {
      itemsInStock: stock.length,
      worthAtMarket: usd(value.atMarket),
      inStockOver30Days: {
        count: aging.length,
        priciest: aging.slice(0, 3).map((it) => ({
          name: it.name,
          price: it.price === null ? "no price" : usd(it.price),
          daysListed: Math.floor((Date.now() - +it.createdAt) / 86_400_000),
        })),
      },
      fixedPriceWellOverMarket: { count: over.length, top: over.slice(0, 3) },
      withoutAPrice: priced.filter((it) => it.price === null).length,
    },
  };
}

type Facts = Awaited<ReturnType<typeof weekFacts>>;

const Note = z.object({
  headline: z.string().max(120),
  points: z.array(z.string().max(240)).min(1).max(4),
});

/** Nothing happened: said in code, no model call. */
const quiet = (f: Facts) =>
  f.sales.count === 0 && f.storeVisitors === 0 && f.itemsListed === 0;

export async function writeNote(f: Facts): Promise<WeeklyNoteBody | null> {
  if (quiet(f))
    return {
      headline: "A quiet week",
      points: [
        "No sales, store visits or new listings last week.",
        "Sharing your store link or opening at a show brings buyers to your page.",
      ],
    };
  return askJson(
    "weekly_note",
    Note,
    [
      {
        role: "system",
        content:
          "You write a short weekly note for a Pokemon card seller from the figures given as JSON. Use only those figures, exactly as written; never estimate or invent a number, card or reason. A headline with the main takeaway, then 2 to 4 points: what happened (compare with the week before only if it helps), then one or two practical suggestions that follow from the figures, such as stock sitting over 30 days, fixed prices well over market, or items without a price. Plain friendly words, no hype, no emoji, no markdown.",
      },
      { role: "user", content: JSON.stringify(f) },
    ],
    {
      headline: `${f.sales.count} sales last week`,
      points: [`Takings were ${f.sales.takings}.`],
    },
  );
}

/**
 * Last week's note, or null. When there is none yet, it is written after the
 * response (so the dashboard doesn't wait) and shows on the next load.
 */
export async function weeklyNoteFor(
  db: Db,
  s: Store,
  timeZone: string,
  schedule: (task: () => Promise<void>) => void,
) {
  const r = lastWeek(localDate(new Date(), timeZone));
  // A store opened after that week has nothing to look back on.
  if (localDate(s.createdAt, timeZone) > r.to) return null;
  const [row] = await db
    .select({ body: weeklyNote.body })
    .from(weeklyNote)
    .where(and(eq(weeklyNote.storeId, s.id), eq(weeklyNote.weekStart, r.from)));
  if (row) return { ...r, body: row.body };
  const key = `${s.id}:${r.from}`;
  if (!aiEnabled() || Date.now() - (tried.get(key) ?? 0) < RETRY_MS)
    return null;
  tried.set(key, Date.now());
  schedule(async () => {
    const body = await writeNote(await weekFacts(db, s, r, timeZone));
    if (body)
      await db
        .insert(weeklyNote)
        .values({ storeId: s.id, weekStart: r.from, body })
        .onConflictDoNothing();
  });
  return null;
}
