import {
  and,
  inArray,
  or,
  eq,
  desc,
  asc,
  isNull,
  isNotNull,
  sql,
  exists,
  lte,
  gt,
} from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import {
  catalogItem,
  auction as a,
  auctionBid as b,
  collectorProfile,
  auctionAward as w,
  auctionNotice as notice,
  bidReview,
  listing,
  store,
  user,
  sellerAccess as g,
  watch,
} from "@/db/schema";
import { stockReason } from "@/lib/ledger";
import { wordConds } from "./catalog";
import { LANGUAGE_LABEL } from "./format";
import type { PublicFilter } from "./storefront";
import { listStock } from "@/lib/listings";
import type { ConditionPhotos } from "./auction-photos";
import { ownPhotoUrl } from "@/lib/pricing/images";
import {
  currencies,
  cap,
  minor,
  bidTerms,
  anonymousTerms,
  perAuctionTerms,
  price,
} from "./bid-money";

type Lot = typeof a.$inferSelect;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
// Transaction start time is unsafe after a wait on a competing bid.
async function clock(db: Tx) {
  const [r] = await db
    .select({ time: sql<string>`clock_timestamp()` })
    .from(sql`(select 1) as t`);
  return new Date(r.time);
}
const validSeller = and(
  eq(g.vendor, true),
  eq(g.auctioneer, true),
  isNull(store.suspendedAt),
);
async function seller(tx: Tx, id: string, exclusive: boolean) {
  return (
    await tx
      .select({
        owner: store.ownerUserId,
        state: store.state,
        mode: store.sellingMode,
        eligible: sql<boolean>`${validSeller}`,
      })
      .from(store)
      .innerJoin(g, eq(store.ownerUserId, g.userId))
      .where(eq(store.id, id))
      .for(exclusive ? "update" : "share")
  )[0];
}
export const terms = z.object({
  listingId: z.uuid(),
  currency: z.enum(
    Object.keys(currencies) as [
      keyof typeof currencies,
      ...(keyof typeof currencies)[],
    ],
  ),
  opening: z.string(),
  increment: z.string(),
  minutes: z.coerce.number().int().min(1).max(10080),
  delay: z.coerce.number().int().min(0).max(10080),
});
export function validateTerms(raw: unknown) {
  const parsed = terms.safeParse(raw);
  if (!parsed.success)
    return {
      error:
        "Choose a listing, currency and duration of one minute to seven days.",
    };
  const { currency, listingId, minutes, delay } = parsed.data,
    scale = currencies[currency];
  const opening = minor(parsed.data.opening, scale),
    increment = minor(parsed.data.increment, scale);
  if (!opening || !increment)
    return {
      error: "Enter positive amounts with up to " + scale + " decimal places.",
    };
  return { currency, listingId, minutes, delay, scale, opening, increment };
}
export async function publish(
  db: Db,
  owner: string,
  storeId: string,
  raw: unknown,
  photos: ConditionPhotos,
  publicationId?: string,
) {
  const checked = validateTerms(raw);
  if ("error" in checked) return { error: checked.error! };
  const { currency, listingId, minutes, delay, scale, opening, increment } =
    checked;
  if (
    !ownPhotoUrl(photos?.front?.url) ||
    !ownPhotoUrl(photos?.back?.url) ||
    photos.front.url === photos.back.url
  )
    return {
      error: "Upload separate photos of the actual item’s front and back.",
    };
  return db.transaction(async (tx) => {
    const s = await seller(tx, storeId, true);
    if (
      !s?.eligible ||
      s.owner !== owner ||
      s.state !== "open" ||
      s.mode !== "online"
    )
      return {
        error: "An approved vendor must open the store in online mode.",
      };
    await tx
      .select({ id: listing.id })
      .from(listing)
      .where(and(eq(listing.id, listingId), eq(listing.storeId, storeId)))
      .for("update");
    const [item] = await listStock(tx, storeId, {
      id: listingId,
      forAuction: true,
    });
    if (!item)
      return {
        error: "Choose an item with at least one free copy.",
      };
    const starts = new Date((await clock(tx)).getTime() + delay * 60000),
      ends = new Date(starts.getTime() + minutes * 60000);
    const [lot] = await tx
      .insert(a)
      .values({
        id: publicationId,
        storeId,
        listingId,
        starts,
        ends,
        originalEnd: ends,
        opening,
        increment,
        currency,
        scale,
        title: item.name,
        description: [
          item.setName,
          item.number && "#" + item.number,
          item.condition,
          item.grader,
          item.grade,
          LANGUAGE_LABEL[item.language],
        ]
          .filter(Boolean)
          .join(" · "),
        image: photos.front.url,
        backImage: photos.back.url,
        frontFileId: photos.front.fileId,
        backFileId: photos.back.fileId,
      })
      .onConflictDoNothing({ target: a.id })
      .returning({ id: a.id });
    if (!lot) return { error: "Already submitted. Check Your auctions." };
    return { id: lot.id };
  });
}

async function lock(tx: Tx, id: string, exclusive: boolean) {
  const [row] = await tx
    .select({ storeId: a.storeId })
    .from(a)
    .where(eq(a.id, id));
  if (!row) return null;
  const s = await seller(tx, row.storeId, exclusive);
  const [lot] = await tx.select().from(a).where(eq(a.id, id)).for("update");
  return s && lot ? { s, lot } : null;
}
function latest(db: Db, id: string) {
  return db
    .select()
    .from(b)
    .where(eq(b.auctionId, id))
    .orderBy(desc(b.seq))
    .limit(1);
}
export const bidSchema = z.object({
  id: z.uuid(),
  currency: z.string().max(3),
  amount: z.string().max(16),
  attempt: z.uuid(),
  terms: z.literal(bidTerms),
  displayName: z.string().max(64),
});
async function blocked(tx: Tx, bidder: string) {
  const [review] = await tx
    .select({ blocked: sql<boolean>`${bidReview.until}>clock_timestamp()` })
    .from(bidReview)
    .where(eq(bidReview.userId, bidder))
    .orderBy(desc(bidReview.createdAt))
    .limit(1);
  return review?.blocked;
}
export async function bid(
  db: Db,
  bidder: string,
  input: unknown,
  network: string | null = null,
) {
  const parsed = bidSchema.safeParse(input);
  if (!parsed.success)
    return { error: "Check the amount and confirm the current terms." };
  const { id, currency, attempt } = parsed.data;

  return db.transaction(async (tx) => {
    const locked = await lock(tx, id, false);
    if (!locked) return { error: "Auction unavailable." };
    const { lot, s } = locked,
      amount = minor(parsed.data.amount, lot.scale);
    if (!amount || currency !== lot.currency)
      return { error: "Check the amount and currency." };
    // The confirmation must match the signed-in account, including after a tab switches accounts.
    const [identity] = await tx
      .select({ username: collectorProfile.username })
      .from(collectorProfile)
      .where(eq(collectorProfile.userId, bidder))
      .for("share");
    if (!identity)
      return { error: "Complete your collector profile before bidding." };
    if (parsed.data.displayName !== "@" + identity.username)
      return {
        error: "Your account changed. Refresh and review the bid again.",
      };
    const [prior] = await tx
      .select()
      .from(b)
      .where(
        and(eq(b.auctionId, id), eq(b.bidder, bidder), eq(b.attempt, attempt)),
      );
    if (prior)
      return prior.amount === amount && prior.terms === parsed.data.terms
        ? { accepted: prior.seq }
        : { error: "This confirmation was already used." };
    const [buyer] = await tx
      .select({ verified: user.emailVerified })
      .from(user)
      .where(eq(user.id, bidder))
      .for("share");
    if (
      !buyer?.verified ||
      !s.eligible ||
      s.mode !== "online" ||
      s.state !== "open" ||
      lot.result ||
      lot.released
    )
      return { error: "Bidding unavailable." };
    if (s.owner === bidder)
      return { error: "You cannot bid on your own auction." };
    if (await blocked(tx, bidder))
      return {
        error: "Bidding temporarily restricted. Contact support for a review.",
      };
    const [high] = await latest(tx, id);
    if (high?.bidder === bidder) return { error: "You’re already leading." };
    const min = high ? high.amount + lot.increment : lot.opening;
    if (amount < min)
      return {
        error:
          min > cap
            ? "Bid limit reached."
            : "Bid at least " + price(lot, min) + ".",
      };
    const [last] = await tx
      .select({ at: b.createdAt })
      .from(b)
      .where(and(eq(b.auctionId, id), eq(b.bidder, bidder)))
      .orderBy(desc(b.seq))
      .limit(1);
    const now = await clock(tx);
    if (now < lot.starts || now >= lot.ends)
      return { error: "Bidding is closed." };
    if (last && now.getTime() - last.at.getTime() < 1000)
      return { error: "Wait a second and try again." };
    const seq = (high?.seq ?? 0) + 1;
    await tx.insert(b).values({
      auctionId: id,
      bidder,
      network,
      amount,
      seq,
      attempt,
      terms: parsed.data.terms,
      createdAt: now,
    });
    if (high?.bidder)
      await tx
        .insert(notice)
        .values({ auctionId: id, userId: high.bidder, kind: "outbid", seq });
    const end = Math.min(
      lot.originalEnd.getTime() + 300000,
      now.getTime() + 30000,
    );
    if (end > lot.ends.getTime())
      await tx
        .update(a)
        .set({ ends: new Date(end) })
        .where(eq(a.id, id));
    return { accepted: seq };
  });
}

type Operation = {
  owner: string;
  action: "cancel" | "handed" | "released" | "offer";
  reference?: string;
  reason: string;
};
export async function settle(db: Db, id: string, op?: Operation) {
  return db.transaction(async (tx) => {
    const locked = await lock(tx, id, true);
    if (!locked || locked.lot.released) return false;
    const { s, lot } = locked;
    if (op && (s.owner !== op.owner || !s.eligible)) return false;
    const [high] = await latest(tx, id);
    const now = await clock(tx);
    if (!lot.result) {
      if (op && (op.action !== "cancel" || high || now >= lot.ends))
        return false;
      if (!op && now < lot.ends) return false;
      const result = op || !s.eligible ? "cancelled" : high ? "won" : "unsold";
      await tx
        .update(a)
        .set({
          result,
          closed: now,
          released: result === "won" ? null : now,
          reason: op?.reason,
        })
        .where(eq(a.id, id));
      if (result === "won")
        await tx.insert(w).values({
          auctionId: id,
          seq: high.seq,
          deadline: new Date(now.getTime() + 86400000),
        });
      if (result === "won" && high?.bidder) {
        await tx.insert(notice).values([
          { auctionId: id, userId: high.bidder, kind: "won", seq: high.seq },
          { auctionId: id, userId: s.owner, kind: "sold", seq: high.seq },
        ]);
        await tx.execute(sql`insert into auction_notice (auction_id,user_id,kind)
          select distinct auction_id,bidder,'lost' from auction_bid where auction_id=${id} and bidder<>${high.bidder} on conflict do nothing`);
      }
      return true;
    }
    const [award] = await tx
      .select()
      .from(w)
      .where(eq(w.auctionId, id))
      .for("update");
    if (!award || award.resolution) return false;
    if (op && op.reference !== undefined && award.reference !== op.reference)
      return false;
    const pending = award.offerSeq !== null && award.seq !== award.offerSeq;
    const [winner] = await tx
      .select()
      .from(b)
      .where(and(eq(b.auctionId, id), eq(b.seq, award.seq)));
    if (now < award.deadline && op?.action === "offer") {
      if (!op.reason.trim() || award.offerSeq !== null || !winner?.bidder)
        return false;
      const [second] = await tx
        .select()
        .from(b)
        .where(and(eq(b.auctionId, id), eq(b.seq, award.seq - 1)))
        .for("share");
      if (
        !second?.bidder ||
        second.bidder === winner.bidder ||
        (await blocked(tx, second.bidder))
      )
        return false;
      await tx
        .update(w)
        .set({
          offerSeq: second.seq,
          reason: op.reason,
          deadline: new Date(now.getTime() + 86400000),
        })
        .where(eq(w.auctionId, id));
      await tx.insert(notice).values([
        {
          auctionId: id,
          userId: winner.bidder,
          kind: "unclaimed",
          seq: award.seq,
        },
        {
          auctionId: id,
          userId: second.bidder,
          kind: "offer",
          seq: second.seq,
        },
      ]);
      return true;
    }
    if (pending && op) return false;
    if (pending && now >= award.deadline) {
      const [candidate] = await tx
        .select({ userId: b.bidder })
        .from(b)
        .where(and(eq(b.auctionId, id), eq(b.seq, award.offerSeq!)));
      for (const userId of [candidate?.userId, s.owner])
        if (userId)
          await tx
            .insert(notice)
            .values({ auctionId: id, userId, kind: "offerExpired" });
    }
    const resolution = now >= award.deadline ? "expired" : op?.action;
    if (
      !resolution ||
      resolution === "cancel" ||
      resolution === "offer" ||
      (resolution === "released" && !op?.reason.trim())
    )
      return false;
    if (resolution !== "handed" && !pending && winner?.bidder)
      await tx.insert(notice).values({
        auctionId: id,
        userId: winner.bidder,
        kind: resolution === "expired" ? "expired" : "unclaimed",
        seq: award.seq,
      });
    await tx
      .update(w)
      .set({ resolution, resolved: now, reason: op?.reason })
      .where(eq(w.auctionId, id));
    await tx.update(a).set({ released: now }).where(eq(a.id, id));
    if (resolution === "handed") {
      await stockReason(tx, "auction_handoff", award.reference);
      const changed = await tx
        .update(listing)
        .set({ qty: sql`${listing.qty} - 1` })
        .where(
          and(
            eq(listing.id, lot.listingId),
            eq(listing.storeId, lot.storeId),
            gt(listing.qty, 0),
          ),
        )
        .returning({ id: listing.id });
      if (!changed.length) throw Error("Invalid auction stock");
    }
    return op && resolution === "expired" ? ("expired" as const) : true;
  });
}
export async function respondOffer(
  db: Db,
  id: string,
  viewer: string,
  accept: boolean,
) {
  return db.transaction(async (tx) => {
    const locked = await lock(tx, id, true);
    if (!locked || locked.lot.released || !locked.s.eligible) return false;
    const [award] = await tx
      .select()
      .from(w)
      .where(eq(w.auctionId, id))
      .for("update");
    if (!award?.offerSeq || award.seq === award.offerSeq) return false;
    const [candidate] = await tx
      .select({ bidder: b.bidder })
      .from(b)
      .where(and(eq(b.auctionId, id), eq(b.seq, award.offerSeq)));
    if (candidate?.bidder !== viewer || (accept && (await blocked(tx, viewer))))
      return false;
    const now = await clock(tx);
    if (now >= award.deadline) return false;
    if (accept) {
      await tx
        .update(w)
        .set({
          seq: award.offerSeq,
          reference: crypto.randomUUID(),
          deadline: new Date(+now + 86400000),
        })
        .where(eq(w.auctionId, id));
      await tx.insert(notice).values([
        { auctionId: id, userId: viewer, kind: "won", seq: award.offerSeq },
        {
          auctionId: id,
          userId: locked.s.owner,
          kind: "sold",
          seq: award.offerSeq,
        },
      ]);
    } else {
      await tx
        .update(w)
        .set({ resolution: "released", resolved: now })
        .where(eq(w.auctionId, id));
      await tx.update(a).set({ released: now }).where(eq(a.id, id));
      await tx
        .insert(notice)
        .values({ auctionId: id, userId: locked.s.owner, kind: "declined" });
    }
    return true;
  });
}
export async function sweepAuctions(db: Db) {
  const due = await db
    .select({ id: a.id })
    .from(a)
    .leftJoin(w, eq(w.auctionId, a.id))
    .where(
      and(
        isNull(a.released),
        or(
          and(isNull(a.result), lte(a.ends, sql`now()`)),
          lte(w.deadline, sql`now()`),
        ),
      ),
    )
    .orderBy(a.ends)
    .limit(50);
  for (const row of due)
    await settle(db, row.id).catch(() =>
      console.error("[auction] settlement failed", row.id),
    );
}
export function startAuctions(db: Db) {
  const g = globalThis as { auctionTimer?: ReturnType<typeof setTimeout> };
  if (g.auctionTimer) return;
  const tick = async () => {
    try {
      await sweepAuctions(db);
      const { queueReminders, deliverAlerts } =
        await import("./auction-alerts");
      await queueReminders(db);
      void deliverAlerts(db).catch(() =>
        console.error("[auction] alert delivery failed"),
      );
    } catch {
      console.error("[auction] check failed");
    } finally {
      g.auctionTimer = setTimeout(tick, 5000);
    }
  };
  g.auctionTimer = setTimeout(tick, 0);
}
export function phase(
  lot: Pick<Lot, "result" | "starts" | "ends">,
  now: number,
) {
  return (
    lot.result ??
    (now < lot.starts.getTime()
      ? "scheduled"
      : now < lot.ends.getTime()
        ? "live"
        : "closing")
  );
}
// Resolve names according to what was agreed to when each bid was made.
// Never join the email column into the public bid projection.
function publicBidName(row: ReturnType<typeof sql>) {
  return sql<string | null>`case ${row}.terms
   when ${bidTerms} then (select '@'||p.username from collector_profile p where p.user_id=${row}.bidder)
   when ${perAuctionTerms} then coalesce((select p.legacy_label from collector_profile p where p.user_id=${row}.bidder),
        (select n.display_name from auction_bidder_name n where n.auction_id=${row}.auction_id and n.bidder=${row}.bidder and n.first_seq<=${row}.seq))
   when ${anonymousTerms} then coalesce((select '@'||p.username from collector_profile p where p.user_id=${row}.bidder and p.legacy_label is not null),
     (select x.prefix from auction_bid_prefix x where x.auction_id=${row}.auction_id and x.seq=${row}.seq and x.bidder=${row}.bidder))
   end`;
}

// A single statement keeps the displayed high bid, end and viewer state consistent.
export async function lots(
  db: Db,
  filter: {
    id?: string;
    owner?: string;
    storeId?: string;
    listingId?: string;
    stock?: PublicFilter;
    viewer?: string;
    stage?: "live" | "scheduled" | "ended";
    tab?: "bids" | "watchlist" | "orders";
    sort?: string;
    limit?: number;
    offset?: number;
  } = {},
) {
  const f = filter.stock;
  const uid = filter.viewer ?? "",
    publicFeed = !filter.id && !filter.tab && !filter.owner;
  const pending = sql<boolean>`coalesce(${w.offerSeq}<>${w.seq},false)`;
  const mine = and(eq(b.bidder, uid), sql`not ${pending}`)!,
    saved = exists(
      db
        .select()
        .from(watch)
        .where(and(eq(watch.auctionId, a.id), eq(watch.userId, uid))),
    );
  const played = exists(
    db
      .select()
      .from(b)
      .where(and(eq(b.auctionId, a.id), eq(b.bidder, uid))),
  );
  const rows = await db
    .select({
      total: filter.stock
        ? sql<number>`count(*) over()`.mapWith(Number)
        : sql<number>`0`,
      lot: {
        id: a.id,
        storeId: a.storeId,
        listingId: a.listingId,
        title: a.title,
        description: a.description,
        image: a.image,
        backImage: a.backImage,
        currency: a.currency,
        scale: a.scale,
        opening: a.opening,
        increment: a.increment,
        starts: a.starts,
        ends: a.ends,
        originalEnd: a.originalEnd,
        result: a.result,
        closed: a.closed,
        released: a.released,
        createdAt: a.createdAt,
      },
      slug: store.slug,
      name: store.name,
      seq: sql<
        number | null
      >`(select max(h.seq) from auction_bid h where h.auction_id=${a.id})`,
      offered: sql<boolean>`coalesce(${pending} and ${b.bidder}=${uid} and ${w.resolution} is null and ${w.deadline}>now(),false)`,
      runnerAmount: filter.owner
        ? sql<
            number | null
          >`(select h.amount from auction_bid h where h.auction_id=${a.id} and h.seq=${w.seq}-1 and h.bidder is not null and not coalesce((select r.until>now() from bid_review r where r.user_id=h.bidder order by r.created_at desc limit 1),false))`.mapWith(
            Number,
          )
        : sql<null>`null`,
      pendingOffer: sql<boolean>`${pending} and ${w.resolution} is null`,
      secondChance: sql<boolean>`${w.offerSeq} is not null`,
      myBidderName:
        filter.id && filter.viewer
          ? sql<
              string | null
            >`(select '@'||p.username from collector_profile p where p.user_id=${uid})`
          : sql<null>`null`,
      highBidderName:
        filter.owner || filter.id ? publicBidName(sql`${b}`) : sql<null>`null`,
      history: filter.id
        ? sql<
            {
              seq: number;
              amount: number;
              alias: number | null;
              displayName: string | null;
              mine: boolean;
              at: string;
            }[]
          >`(select coalesce(json_agg(x order by x.seq desc),'[]') from
              (select h.seq,h.amount,h.created_at as at,coalesce(h.bidder=${uid},false) as mine,
                      identity.label as "displayName",
                      case when identity.label is null then
                        (select min(f.seq) from auction_bid f where f.auction_id=h.auction_id and f.bidder=h.bidder)
                      end as alias
               from auction_bid h
               cross join lateral (select ${publicBidName(sql`h`)} as label) identity
               where h.auction_id=${a.id} order by h.seq desc limit 25)x)`
        : sql<
            {
              seq: number;
              amount: number;
              alias: number | null;
              displayName: string | null;
              mine: boolean;
              at: string;
            }[]
          >`'[]'::json`,
      amount: b.amount,
      leading: sql<boolean>`coalesce(${mine},false)`,
      owner: sql<boolean>`${store.ownerUserId}=${uid}`,
      played: sql<boolean>`${played}`,
      saved: sql<boolean>`${saved}`,
      now: sql<string>`clock_timestamp()`,
      resolution: w.resolution,
      deadline: w.deadline,
      reference: sql<
        string | null
      >`case when ${mine} or ${store.ownerUserId}=${uid} then ${w.reference} end`,
    })
    .from(a)
    .innerJoin(store, eq(store.id, a.storeId))
    .innerJoin(g, eq(g.userId, store.ownerUserId))
    .innerJoin(listing, eq(listing.id, a.listingId))
    .leftJoin(catalogItem, eq(catalogItem.id, listing.catalogItemId))
    .leftJoin(w, eq(w.auctionId, a.id))
    .leftJoin(
      b,
      and(
        eq(b.auctionId, a.id),
        sql`${b.seq}=coalesce(${w.offerSeq},${w.seq},(select max(h.seq) from auction_bid h where h.auction_id=${a.id}))`,
      ),
    )
    .where(
      and(
        filter.id ? eq(a.id, filter.id) : undefined,
        filter.storeId ? eq(a.storeId, filter.storeId) : undefined,
        filter.listingId ? eq(a.listingId, filter.listingId) : undefined,
        f?.type ? eq(listing.kind, f.type) : undefined,
        f?.langs?.length ? inArray(listing.language, f.langs) : undefined,
        ...(f?.q
          ? wordConds(
              f.q,
              [a.title, a.description],
              sql`coalesce(${listing.number}, ${catalogItem.number})`,
            )
          : []),
        filter.owner ? eq(store.ownerUserId, filter.owner) : undefined,
        filter.stage === "live"
          ? sql`${a.result} is null and ${a.starts}<=now() and ${a.ends}>now()`
          : filter.stage === "scheduled"
            ? sql`${a.result} is null and ${a.starts}>now()`
            : filter.stage === "ended"
              ? sql`(${a.result} is not null or ${a.ends}<=now())`
              : undefined,
        publicFeed
          ? and(
              validSeller,
              filter.storeId && filter.listingId
                ? isNull(a.released)
                : and(isNull(a.result), sql`${a.ends}>now()`),
            )
          : undefined,
        filter.tab === "watchlist"
          ? saved
          : filter.tab === "bids"
            ? played
            : filter.tab === "orders"
              ? and(isNotNull(w.auctionId), mine)
              : undefined,
      ),
    )
    .orderBy(
      ...(publicFeed
        ? [
            ...(filter.sort === "new"
              ? [desc(a.createdAt)]
              : filter.sort === "opening"
                ? [asc(a.currency), asc(a.opening)]
                : filter.sort === "count"
                  ? [sql`${b.seq} desc nulls last`]
                  : [sql`${a.starts} > now()`]),
            asc(a.ends),
          ]
        : filter.owner
          ? [
              sql`case when ${w.deadline} > now() and ${w.resolution} is null then 0 when ${a.result} is null then 1 else 2 end`,
              sql`coalesce(${w.deadline}, ${a.ends})`,
            ]
          : [
              sql`case when ${pending} and ${b.bidder}=${uid} and ${w.deadline}>now() and ${w.resolution} is null then 0 else 1 end`,
              desc(a.createdAt),
            ]),
      a.id,
    )
    .limit(filter.limit ?? 40)
    .offset(filter.offset ?? 0);
  return rows.map(({ lot, now, ...r }) => {
    const next = r.amount === null ? lot.opening : r.amount + lot.increment;
    const time = new Date(now).getTime();
    return {
      ...r,
      ...lot,
      description: lot.description
        .replace(/\bJA$/, "JP")
        .replace(/\bZH$/, "CN"),
      now: time,
      phase: phase(lot, time),
      next: next > cap ? null : next,
    };
  });
}
export type PublicLot = Awaited<ReturnType<typeof lots>>[number];
export async function winnerContact(db: Db, owner: string, id: string) {
  const [row] = await db
    .select({ email: user.email })
    .from(a)
    .innerJoin(store, eq(store.id, a.storeId))
    .innerJoin(g, eq(g.userId, store.ownerUserId))
    .innerJoin(w, eq(w.auctionId, a.id))
    .innerJoin(b, and(eq(b.auctionId, w.auctionId), eq(b.seq, w.seq)))
    .innerJoin(user, eq(user.id, b.bidder))
    .where(
      and(
        eq(a.id, id),
        eq(store.ownerUserId, owner),
        validSeller,
        isNull(a.released),
        sql`(${w.offerSeq} is null or ${w.offerSeq}=${w.seq}) and ${w.deadline}>clock_timestamp()`,
      ),
    );
  return row?.email;
}
