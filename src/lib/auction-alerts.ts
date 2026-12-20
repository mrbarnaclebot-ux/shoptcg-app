import { and, eq, isNull, sql, lt, lte } from "drizzle-orm";
import type { Db } from "@/db";
import {
  auctionNotice as n,
  auctionPreference as p,
  auction as a,
  user,
} from "@/db/schema";
import { appUrl } from "./deployed";
import { sendAuctionEmail } from "./email";
import { pushToUser } from "./push";

export const titles: Record<string, string> = {
  outbid: "You’ve been outbid",
  ending: "A watched auction ends soon",
  won: "You won",
  sold: "Winning bid received",
  lost: "Auction ended",
  offer: "You have a second-chance offer",
  declined: "Offer declined",
  offerExpired: "Second-chance offer expired",
  unclaimed: "Win marked unclaimed",
  expired: "Handoff window ended",
  due: "Handoff due within an hour",
};
export async function queueReminders(db: Db) {
  await db.execute(
    sql`update auction_bid set network=null where network is not null and created_at<now()-interval '30 days'`,
  );
  await db.execute(sql`insert into auction_notice(auction_id,user_id,kind)
 select a.id,w.user_id,'ending' from auction a join watch w on w.auction_id=a.id
 where a.result is null and a.starts<=now() and a.ends between now() and now()+interval '5 minutes'
 on conflict do nothing`);
  await db.execute(sql`insert into auction_notice(auction_id,user_id,kind,seq)
 select a.id,s.owner_user_id,'due',w.seq from auction a join auction_award w on a.id=w.auction_id join store s on s.id=a.store_id
 where a.released is null and (w.offer_seq is null or w.offer_seq=w.seq) and w.deadline between now() and now()+interval '1 hour' on conflict do nothing`);
}
export async function deliverAlerts(db: Db) {
  const jobs = await db.transaction(async (tx) => {
    const rows = await tx
      .select({
        job: n,
        title: a.title,
        email: user.email,
        verified: user.emailVerified,
        push: p.push,
        optional: p.email,
        stale: sql<boolean>`case when ${n.kind}='outbid' then ${a.ends}<=now() or ${a.result} is not null or exists(select from auction_bid x where x.auction_id=${a.id} and x.bidder=${n.userId} and x.seq>${n.seq})
 when ${n.kind}='ending' then ${a.ends}<=now() or ${a.result} is not null or not exists(select from watch x where x.auction_id=${a.id} and x.user_id=${n.userId})
 when ${n.kind} in ('won','sold','offer','due') then not exists(select from auction_award w where w.auction_id=${a.id} and w.resolution is null and w.deadline>now() and
 (case when ${n.kind}='offer' then w.offer_seq=${n.seq} and w.seq<>w.offer_seq else w.seq=${n.seq} and (w.offer_seq is null or w.seq=w.offer_seq) end))
 else false end`,
      })
      .from(n)
      .innerJoin(a, eq(n.auctionId, a.id))
      .innerJoin(user, eq(n.userId, user.id))
      .leftJoin(p, eq(p.userId, user.id))
      .where(
        and(isNull(n.delivered), lte(n.retryAt, sql`now()`), lt(n.tries, 5)),
      )
      .orderBy(sql`case when ${n.kind}='lost' then 1 else 0 end`, n.createdAt)
      .limit(40)
      .for("update", { of: n, skipLocked: true });
    if (rows.length)
      await tx
        .update(n)
        .set({
          retryAt: sql`now()+interval '2 minutes'`,
          tries: sql`${n.tries}+1`,
        })
        .where(
          sql`${n.id} in (${sql.join(
            rows.map((r) => sql`${r.job.id}`),
            sql`,`,
          )})`,
        );
    return rows;
  });
  for (let i = 0; i < jobs.length; i += 5)
    await Promise.all(
      jobs
        .slice(i, i + 5)
        .map(async ({ job, title, email, verified, push, optional, stale }) => {
          const kind = job.kind,
            subject = titles[kind],
            url = "/account/auction/" + job.auctionId;
          try {
            if (!stale && verified) {
              if (
                ["won", "sold", "offer"].includes(kind) ||
                (optional && ["outbid", "due"].includes(kind))
              )
                await sendAuctionEmail(
                  email,
                  kind,
                  subject,
                  title + "\n\n" + new URL(url, appUrl()).href,
                );
              if (push && kind !== "lost")
                await pushToUser(db, job.userId, {
                  title: subject,
                  body: title,
                  tag: "auction-" + job.auctionId,
                  url,
                });
            }
            await db
              .update(n)
              .set({ delivered: new Date() })
              .where(eq(n.id, job.id));
          } catch {
            console.error("[auction] notification failed", job.id);
          }
        }),
    );
}
