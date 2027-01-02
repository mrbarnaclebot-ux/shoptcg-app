import { and, desc, eq, inArray, isNull, min, sql, sum } from "drizzle-orm";
import type { Db } from "@/db/open";
import {
  activeHold,
  catalogItem,
  listing,
  request,
  requestLine,
  sale,
  saleVoid,
  store,
  type RequestStatus,
} from "@/db/schema";
import { safeImageUrl } from "@/lib/pricing/images";

// Expiry is lazy: a pending row past its expires_at reads as expired whether
// or not the sweeper has flipped it yet, so correctness never waits on a timer.
export const effectiveStatus = sql<RequestStatus>`case when ${request.status} = 'pending' and ${request.expiresAt} <= now() then 'expired' else ${request.status} end`;

export type Held = Map<string, { qty: number; endsAt: Date | null }>;

/** Units held by active requests in this store, by listing, with the soonest release. */
export async function heldByListing(
  db: Db,
  storeId: string,
  ids?: string[],
): Promise<Held> {
  const rows = await db
    .select({
      id: activeHold.listingId,
      qty: sum(activeHold.qty).mapWith(Number),
      endsAt: min(activeHold.expiresAt),
    })
    .from(activeHold)
    .where(
      and(
        eq(activeHold.storeId, storeId),
        ids ? inArray(activeHold.listingId, ids) : undefined,
      ),
    )
    .groupBy(activeHold.listingId);
  return new Map(
    rows.map((r) => [
      r.id,
      { qty: r.qty, endsAt: r.endsAt ? new Date(r.endsAt) : null },
    ]),
  );
}

const coalesce = <T>(a: unknown, b: unknown) => sql<T>`coalesce(${a}, ${b})`;

/** Request lines with what the ticket shows, grouped by request id. */
export async function linesFor(db: Db, requestIds: string[]) {
  if (!requestIds.length) return new Map<string, Line[]>();
  const rows = await db
    .select({
      requestId: requestLine.requestId,
      listingId: requestLine.listingId,
      qty: requestLine.qty,
      price: requestLine.quotedPrice,
      promotionPct: requestLine.promotionPct,
      name: coalesce<string>(listing.name, catalogItem.name),
      setName: coalesce<string | null>(listing.setName, catalogItem.setName),
      number: coalesce<string | null>(listing.number, catalogItem.number),
      grader: coalesce<string | null>(listing.grader, catalogItem.grader),
      grade: coalesce<string | null>(listing.grade, catalogItem.grade),
      imageUrl: coalesce<string | null>(listing.imageUrl, catalogItem.imageUrl),
      kind: listing.kind,
      condition: listing.condition,
      language: listing.language,
    })
    .from(requestLine)
    .innerJoin(listing, eq(listing.id, requestLine.listingId))
    .leftJoin(catalogItem, eq(catalogItem.id, listing.catalogItemId))
    .where(inArray(requestLine.requestId, requestIds))
    .orderBy(requestLine.listingId);
  const by = new Map<string, Line[]>();
  for (const r of rows) {
    const line = {
      ...r,
      price: Number(r.price),
      imageUrl: safeImageUrl(r.imageUrl),
    };
    by.set(r.requestId, [...(by.get(r.requestId) ?? []), line]);
  }
  return by;
}

export type Line = {
  promotionPct?: number | null;
  listingId: string;
  qty: number;
  price: number;
  name: string;
  setName: string | null;
  number: string | null;
  grader: string | null;
  grade: string | null;
  imageUrl: string | null;
  kind: "raw" | "graded" | "sealed" | "other";
  condition: "NM" | "LP" | "MP" | "HP" | "DMG" | null;
  language: "en" | "ja" | "zh";
};

const ticketCols = {
  id: request.id,
  code: request.code,
  status: effectiveStatus,
  buyerName: request.buyerName,
  isTest: request.isTest,
  walkUp: request.walkUp,
  onlineOrder: request.onlineOrder,
  acceptedAt: request.acceptedAt,
  expiresAt: request.expiresAt,
  createdAt: request.createdAt,
};

/** The proxy only needs ownership and the route, never the order contents. */
export async function ownsRequest(
  db: Db,
  storeId: string,
  id: string,
  sessionId: string,
) {
  const [match] = await db
    .select({ id: request.id })
    .from(request)
    .where(
      and(
        eq(request.storeId, storeId),
        eq(request.id, id),
        eq(request.sessionId, sessionId),
      ),
    );
  return !!match;
}

/** The buyer's own request, or null unless their cookie created it. */
export async function buyerRequest(db: Db, id: string, sessionId: string) {
  const [row] = await db
    .select({
      ...ticketCols,
      storeName: store.name,
      slug: store.slug,
      tableLabel: store.tableLabel,
      sellingMode: sql<
        "online" | "table"
      >`case when ${request.onlineOrder} or ${request.claimEventId} is not null then 'online' when ${request.isTest} then ${store.sellingMode} else 'table' end`,
      fulfil: request.fulfil,
      payWith: request.payWith,
      deliveryAddress: request.deliveryAddress,
      removedItems: request.removedItems,
      // Only for a buyer who chose transfer: the page shows it to nobody else.
      bankDetails: sql<
        string | null
      >`case when ${request.payWith} = 'transfer' then ${request.transferDetails} end`,
      whatsapp: sql<
        string | null
      >`case when ${request.onlineOrder} or ${request.claimEventId} is not null then ${store.whatsapp} end`,
    })
    .from(request)
    .innerJoin(store, eq(store.id, request.storeId))
    .where(and(eq(request.id, id), eq(request.sessionId, sessionId)));
  if (!row) return null;
  const lines = (await linesFor(db, [id])).get(id) ?? [];
  return { ...row, lines };
}

let zones: Promise<Set<string>> | undefined;

/**
 * This zone if Postgres knows it, else UTC: a browser can name a zone newer than
 * the database's data, and date_trunc errors on those. The view costs ~165 ms, so
 * it's read once a process.
 */
export async function postgresZone(db: Db, zone: string) {
  zones ??= (
    db.execute(sql`select name from pg_timezone_names`) as Promise<unknown>
  ).then((r) => {
    // postgres-js returns the rows, PGlite wraps them.
    const rows = (Array.isArray(r) ? r : (r as { rows: unknown[] }).rows) as {
      name: string;
    }[];
    return new Set(rows.map((row) => row.name));
  });
  try {
    return (await zones).has(zone) ? zone : "UTC";
  } catch (err) {
    zones = undefined;
    throw err;
  }
}

/** Midnight today in this zone: a show day is the seller's, not the database's. */
export const dayStart = (timeZone: string) =>
  sql`date_trunc('day', now(), ${timeZone})`;

export const queueSize = 20;
export async function storeQueue(
  db: Db,
  storeId: string,
  timeZone: string,
  page = 0,
  filter = "",
) {
  const base = and(eq(request.storeId, storeId), isNull(request.claimEventId));
  const select = () =>
    db.select({ ...ticketCols, buyerEmail: request.buyerEmail }).from(request);
  const [active, expired] = await Promise.all([
    select()
      .where(
        and(
          base,
          sql`${effectiveStatus}='pending'`,
          filter === "new"
            ? isNull(request.acceptedAt)
            : filter === "awaiting"
              ? sql`${request.acceptedAt} is not null`
              : undefined,
        ),
      )
      .orderBy(
        request.onlineOrder,
        sql`case when ${request.onlineOrder} then ${request.acceptedAt} is not null else false end`,
        sql`case when ${request.onlineOrder} then ${request.createdAt} end`,
        desc(request.createdAt),
        request.id,
      )
      .limit(queueSize + 1)
      .offset(page * queueSize),
    select()
      .where(
        and(
          base,
          eq(request.onlineOrder, false),
          sql`${effectiveStatus}='expired' and ${request.createdAt} >= ${dayStart(timeZone)}`,
        ),
      )
      .orderBy(desc(request.createdAt))
      .limit(100),
  ]);
  const rows = [...active.slice(0, queueSize), ...expired];
  const lines = await linesFor(
    db,
    rows.map((r) => r.id),
  );
  const tickets = rows.map((r) => ({ ...r, lines: lines.get(r.id) ?? [] }));
  return {
    more: active.length > queueSize,
    pending: tickets.filter((t) => t.status === "pending"),
    expired: tickets.filter((t) => t.status === "expired"),
  };
}

export async function recentOrders(
  db: Db,
  storeId: string,
  q: string,
  page: number,
  limit: number,
) {
  const term = q.trim().toLowerCase().slice(0, 80);
  return db
    .select({
      ...ticketCols,
      paid: sale.total,
      voided: saleVoid.createdAt,
      decided: request.decidedAt,
    })
    .from(request)
    .leftJoin(sale, eq(sale.requestId, request.id))
    .leftJoin(saleVoid, eq(saleVoid.saleId, sale.id))
    .where(
      and(
        eq(request.storeId, storeId),
        eq(request.onlineOrder, true),
        term
          ? sql`(strpos(lower(${request.code}),${term})>0 or strpos(lower(${request.buyerName}),${term})>0)`
          : sql`${effectiveStatus}<>'pending'`,
      ),
    )
    .orderBy(
      desc(
        sql`coalesce(${saleVoid.createdAt},${request.decidedAt},${request.expiresAt},${request.createdAt})`,
      ),
      request.id,
    )
    .limit(limit + 1)
    .offset(page * limit);
}

/**
 * Buyers still holding something: what pausing or stopping would leave waiting.
 * `tests` counts the vendor's test requests too, as the queue and its chime do.
 */
export async function waitingCount(
  db: Db,
  storeId: string,
  { tests = false } = {},
) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(request)
    .where(
      and(
        eq(request.storeId, storeId),
        tests ? undefined : eq(request.isTest, false),
        eq(request.walkUp, false),
        isNull(request.claimEventId),
        sql`${effectiveStatus} = 'pending'`,
      ),
    );
  return row?.n ?? 0;
}

/** Only show a buyer their own reservations at this store. */
export async function pendingReservations(
  db: Db,
  k: { sessionId: string; storeId: string },
  wanted: { listingId: string; qty: number }[],
) {
  const rows = await db
    .select({ id: request.id, code: request.code, online: request.onlineOrder })
    .from(request)
    .where(
      and(
        eq(request.sessionId, k.sessionId),
        eq(request.storeId, k.storeId),
        isNull(request.claimEventId),
        sql`${effectiveStatus} = 'pending'`,
      ),
    );
  const held = await linesFor(
    db,
    rows.map((r) => r.id),
  );
  const key = (ls: { listingId: string; qty: number }[]) =>
    ls
      .map((l) => `${l.listingId}:${l.qty}`)
      .sort()
      .join();
  return {
    duplicate: rows.find((r) => key(held.get(r.id) ?? []) === key(wanted)),
    open: rows,
  };
}

export type QueueTicket = Awaited<
  ReturnType<typeof storeQueue>
>["pending"][number];
