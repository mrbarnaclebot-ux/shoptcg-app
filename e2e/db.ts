import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { isDeployed } from "../src/lib/deployed";

export const hasDb = Boolean(process.env.DATABASE_URL);

/**
 * A sale last week, which the real flow can't make: created_at can't be set and
 * a sale can't be updated. Test-only: refuses to run against a deployed service.
 */
export async function addPastSale(slug: string, total: string, daysAgo = 7) {
  const sql = localDb();
  try {
    const at = new Date(Date.now() - daysAgo * 86_400_000);
    const [{ id: storeId }] =
      await sql`select id from store where slug = ${slug}`;
    const [{ id: requestId }] = await sql`
      insert into request (store_id, code, status, terms_version, session_id, created_at, expires_at)
      values (${storeId}, '2222', 'confirmed', '1', ${randomUUID()}, ${new Date(at.getTime() - 1000)}, ${at})
      returning id`;
    const [{ id: saleId }] = await sql`
      insert into sale (store_id, request_id, seq, receipt_no, store_name, buyer_name, buyer_email, subtotal, total, payment_method, created_at)
      values (${storeId}, ${requestId}, 9000, 'R-9000', 'E2E Cards', 'Past Buyer', 'past@example.test', ${total}, ${total}, 'cash', ${at})
      returning id`;
    await sql`
      insert into sale_line (sale_id, line_no, listing_id, name, language, qty, unit_price, quoted_price)
      values (${saleId}, 1, ${randomUUID()}, 'Old stock', 'en', 1, ${total}, ${total})`;
    return at.toISOString().slice(0, 10);
  } finally {
    await sql.end();
  }
}

export async function createEarlierBid(id: string, email: string) {
  const sql = localDb();
  try {
    const [bid] =
      await sql`insert into auction_bid (auction_id,seq,bidder,amount,attempt,terms)
 select ${id},1,id,1800000,${randomUUID()},'2026-12-21' from "user" where email=${email} returning seq`;
    if (!bid) throw new Error("Missing collector fixture");
  } finally {
    await sql.end();
  }
}

export async function simulateSharedNetwork(id: string) {
  const sql = localDb();
  try {
    await sql`update auction_bid set network=${randomUUID()} where auction_id=${id}`;
  } finally {
    await sql.end();
  }
}
export async function closeAuction(id: string) {
  const sql = localDb();
  try {
    await sql`update auction set starts=now()-interval '1 minute', original_end=now()-interval '1 second',ends=now()-interval '1 second' where id=${id}`;
  } finally {
    await sql.end();
  }
}
function localDb() {
  const host = new URL(process.env.DATABASE_URL!).hostname;
  if (isDeployed() || !["localhost", "127.0.0.1"].includes(host))
    throw new Error("e2e/db.ts only runs against a local database");
  return postgres(process.env.DATABASE_URL!, { max: 1 });
}

/** A reviewed vendor without auction rights, with the same account also used to shop. */
export async function verifiedVendor(email: string, slug: string) {
  const sql = localDb();
  try {
    await sql.begin(async (tx) => {
      const [{ id }] = await tx`select id from "user" where email=${email}`;
      await tx`insert into seller_access (user_id, vendor, auctioneer, reviewed) values (${id},true,true,true)`;
      await tx`insert into store (slug, name, owner_user_id) values (${slug},'Orbit TCG',${id})`;
    });
  } finally {
    await sql.end();
  }
}

/** A push row for a vendor: real subscribing needs a push service. */
export async function addPushRow(email: string, endpoint: string) {
  const sql = localDb();
  try {
    const [{ id }] = await sql`select id from "user" where email = ${email}`;
    await sql`insert into push_subscription (endpoint, user_id, p256dh, auth)
      values (${endpoint}, ${id}, 'k', 'a')`;
  } finally {
    await sql.end();
  }
}

export async function pushRowExists(endpoint: string) {
  const sql = localDb();
  try {
    const rows =
      await sql`select 1 from push_subscription where endpoint = ${endpoint}`;
    return rows.length > 0;
  } finally {
    await sql.end();
  }
}

export async function userExists(email: string) {
  const sql = localDb();
  try {
    const rows = await sql`select 1 from "user" where email = ${email}`;
    return rows.length > 0;
  } finally {
    await sql.end();
  }
}

/** Invite rows can't be expired through the UI before 14 days. */
export async function expireInvite(id: string) {
  const sql = localDb();
  try {
    await sql`update invite set expires_at = now() - interval '1 second' where id = ${id}`;
  } finally {
    await sql.end();
  }
}

export async function inviteRow(id: string) {
  const sql = localDb();
  try {
    const [row] =
      await sql`select used_at, revoked_at, reserved_email, redeemed_by from invite where id = ${id}`;
    return row;
  } finally {
    await sql.end();
  }
}

export async function invitesLabelled(label: string) {
  const sql = localDb();
  try {
    const [{ n }] =
      await sql`select count(*)::int n from invite where label = ${label}`;
    return n as number;
  } finally {
    await sql.end();
  }
}

/** Moves the store's opening back, as if it had been open this many hours. */
export async function openedHoursAgo(slug: string, hours: number) {
  const sql = localDb();
  try {
    await sql`update store set opened_at = now() - make_interval(hours => ${hours})
      where slug = ${slug}`;
  } finally {
    await sql.end();
  }
}

/**
 * Mixed art for layout checks: a wide product shot on the sealed box and a
 * hand-added item with a long name and an odd-ratio photo.
 */
export async function mixStock(slug: string) {
  const sql = localDb();
  try {
    const [{ id: storeId }] =
      await sql`select id from store where slug = ${slug}`;
    await sql`update listing set image_url = 'https://assets.tcgdex.net/en/swsh/swsh7/logo.png'
      where store_id = ${storeId} and kind = 'sealed'`;
    const [{ id }] = await sql`
      insert into listing (store_id, kind, language, name, set_name, number, condition, qty, override_price, image_url)
      values (${storeId}, 'raw', 'en', 'Pikachu with Grey Felt Hat, Van Gogh Museum promo in its sleeve', 'SVP Black Star Promos', '085', 'NM', 2, '120', 'https://assets.tcgdex.net/en/sv/sv03.5/symbol.png')
      returning id`;
    return id as string;
  } finally {
    await sql.end();
  }
}

/** More stock than one store page shows; a thousand adds by hand is no test. */
export async function bulkStock(slug: string, n: number) {
  const sql = localDb();
  try {
    await sql`
      insert into listing (store_id, kind, language, name, condition, qty, override_price)
      select s.id, 'raw', 'en', 'Bulk ' || lpad(i::text, 4, '0'), 'NM', 1, '1'
      from store s, generate_series(1, ${n}::int) i
      where s.slug = ${slug}`;
  } finally {
    await sql.end();
  }
}

/** Advance only the test store’s outstanding transfer deadlines. */
export async function expireTransfers(slug: string) {
  const sql = localDb();
  try {
    const updated =
      await sql`update request set created_at=now()-interval '24 hours 1 minute',expires_at=now()-interval '1 minute' where store_id=(select id from store where slug=${slug}) and online_order and status='pending' and pay_with='transfer' and expires_at=created_at+interval '24 hours' returning id`;
    return updated.length;
  } finally {
    await sql.end();
  }
}

/** Make the single seeded art-backed Charizard a non-English printing. */
export async function foreignPrinting(slug: string, language: "ja" | "zh") {
  const sql = localDb();
  try {
    await sql`update store set second_currency='LKR', fx_rate=300 where slug=${slug}`;
    const rows =
      await sql`update listing set language=${language} where store_id=(select id from store where slug=${slug}) and override_price=265.50 returning id`;
    if (rows.length !== 1) throw Error("Missing test printing");
    return String(rows[0].id);
  } finally {
    await sql.end();
  }
}
