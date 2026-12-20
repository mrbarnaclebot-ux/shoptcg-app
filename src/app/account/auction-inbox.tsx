import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auctionNotice as n, auction, auctionPreference } from "@/db/schema";
import { titles } from "@/lib/auction-alerts";
import { vapid } from "@/lib/push";
import { LocalTime } from "@/components/local-time";
import { AlertOptions } from "./alert-options";

export async function AuctionInbox({ uid }: { uid: string }) {
  const items = await getDb()
    .select({ notice: n, title: auction.title })
    .from(n)
    .innerJoin(auction, eq(n.auctionId, auction.id))
    .where(eq(n.userId, uid))
    .orderBy(desc(n.createdAt))
    .limit(12);
  if (!items.length) return null;
  return (
    <details className="rounded-xl border border-border px-4">
      <summary className="py-3 cursor-pointer font-semibold">
        Auction alerts · {titles[items[0].notice.kind]}
      </summary>
      <ul className="divide-y divide-border">
        {items.map(({ notice: r, title }) => (
          <li key={r.id}>
            <Link
              className="block py-3 hover:underline"
              href={"/account/auction/" + r.auctionId}
            >
              {titles[r.kind]} · {title}
              <div className="text-xs text-muted-foreground">
                <LocalTime value={r.createdAt} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
export async function AlertSettings({ uid }: { uid: string }) {
  const [pref] = await getDb()
    .select()
    .from(auctionPreference)
    .where(eq(auctionPreference.userId, uid));
  return (
    <AlertOptions
      enabled={!!pref?.push}
      email={!!pref?.email}
      publicKey={vapid()?.publicKey ?? null}
    />
  );
}
