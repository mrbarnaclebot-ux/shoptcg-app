import { desc, eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import Link from "next/link";
import { getDb } from "@/db";
import {
  user,
  auctionBid as b,
  auction,
  bidReview as review,
} from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { price } from "@/lib/bid-money";
import { LocalTime } from "@/components/local-time";
import { lineButton } from "@/components/ticket-button";

async function decide(form: FormData) {
  "use server";
  const moderator = await requireAdmin(),
    userId = String(form.get("bidder") ?? ""),
    reason = String(form.get("reason") ?? "").trim(),
    action = form.get("decision");
  if (
    !userId ||
    userId === moderator.id ||
    !reason ||
    reason.length > 300 ||
    !["pause", "restore"].includes(String(action))
  )
    return;
  await getDb().transaction(async (tx) => {
    const [row] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");
    if (row)
      await tx.insert(review).values({
        userId,
        reason,
        moderator: moderator.id,
        until:
          action === "pause"
            ? sql`clock_timestamp()+interval '7 days'`
            : sql`clock_timestamp()`,
      });
  });
  refresh();
}

export async function BidReviews({ adminId }: { adminId: string }) {
  const db = getDb();
  const recent = sql`now()-interval '30 days'`;
  const rows = db
    .select({
      email: user.email,
      id: user.id,
      missed:
        sql<number>`(select count(*)::int from auction_notice n where n.user_id="user"."id" and n.kind in ('expired','unclaimed') and n.created_at>${recent})`.as(
          "missed",
        ),
      shared:
        sql<boolean>`exists(select from auction_bid m join auction_bid k on m.auction_id=k.auction_id and m.network=k.network and m.bidder<>k.bidder where m.bidder="user"."id" and m.created_at>${recent})`.as(
          "shared",
        ),
      rapid:
        sql<boolean>`exists(select from auction_bid m where m.bidder="user"."id" and m.created_at>${recent} group by m.auction_id,date_trunc('minute',m.created_at) having count(*)>=10)`.as(
          "rapid",
        ),
      paused:
        sql<boolean>`coalesce((select r.until>now() from bid_review r where r.user_id="user"."id" order by r.created_at desc limit 1),false)`.as(
          "paused",
        ),
    })
    .from(user)
    .where(
      sql`exists(select from auction_bid b where b.bidder="user"."id" and b.created_at>${recent}) or exists(select from bid_review r where r.user_id="user"."id" and r.created_at>${recent})`,
    )
    .as("signals");
  const flagged = await db
    .select()
    .from(rows)
    .where(sql`paused or shared or rapid or missed>=2`)
    .orderBy(sql`paused desc,missed desc`)
    .limit(50);
  const audit = await db
    .select({ r: review, email: user.email })
    .from(review)
    .innerJoin(user, eq(review.userId, user.id))
    .orderBy(desc(review.createdAt))
    .limit(15);
  return (
    <details className="border-y border-border py-3">
      <summary className="cursor-pointer py-3 font-bold">
        Bid reviews · {flagged.length}
      </summary>
      <p className="text-sm">
        Last 30 days. Shared Wi-Fi and fast bidding can be legitimate. Review
        bids before acting. Restrictions affect new bids only.
      </p>
      {flagged.map(async (r) => {
        const history = await db
          .select({
            b,
            title: auction.title,
            currency: auction.currency,
            scale: auction.scale,
          })
          .from(b)
          .innerJoin(auction, eq(auction.id, b.auctionId))
          .where(eq(b.bidder, r.id))
          .orderBy(desc(b.createdAt))
          .limit(10);
        return (
          <details
            className="border-b border-border py-3 [overflow-wrap:anywhere]"
            key={r.id}
          >
            <summary className="cursor-pointer py-3">
              {r.email} · {r.missed} unclaimed or expired{" "}
              {r.shared && " · Shared network"}
              {r.rapid && " · Fast bids"}
              {r.paused && " · Paused"}
            </summary>
            {history.map((h) => (
              <Link
                className="block py-2 underline text-sm"
                key={h.b.attempt}
                href={"/account/auction/" + h.b.auctionId}
              >
                {h.title} · #{h.b.seq} · {price(h, h.b.amount)} ·{" "}
                <LocalTime value={h.b.createdAt} />
              </Link>
            ))}
            {r.id !== adminId && (
              <form action={decide} className="grid gap-2">
                <input type="hidden" name="bidder" value={r.id} />
                <label>
                  Review reason
                  <input
                    className="block border p-3 w-full"
                    name="reason"
                    required
                    maxLength={300}
                  />
                </label>
                <button
                  className={lineButton}
                  name="decision"
                  value={r.paused ? "restore" : "pause"}
                >
                  {r.paused ? "Restore bidding" : "Pause bidding for 7 days"}
                </button>
              </form>
            )}
          </details>
        );
      })}
      <h3 className="mt-4 font-bold">Recent decisions</h3>
      {audit.map(({ r, email }) => (
        <p key={r.id} className="py-2 text-sm [overflow-wrap:anywhere]">
          {email} · {+r.until - +r.createdAt > 10000 ? "Paused" : "Restored"} ·{" "}
          <LocalTime value={r.createdAt} /> · {r.reason}
        </p>
      ))}
    </details>
  );
}
