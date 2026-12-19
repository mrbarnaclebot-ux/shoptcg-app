import { Suspense } from "react";
import Link from "next/link";
import { getDb } from "@/db";
import { requireStore, sellerTimeZone } from "@/lib/session";
import { access } from "@/lib/access";
import { lots, winnerContact } from "@/lib/auctions";
import { listStock, MAX_ACTIVE_LISTINGS } from "@/lib/listings";
import { price } from "@/lib/bid-money";
import { lineButton } from "@/components/ticket-button";
import { AuctionForm } from "./auction-form";
import { AuctionResolution } from "./resolution";
type Props = PageProps<"/dashboard/auctions">;
export default function Auctions(props: Props) {
  return (
    <main className="w-full max-w-3xl mx-auto px-5 py-8 grid gap-6">
      <Link href="/dashboard">← Dashboard</Link>
      <h1 className="font-display text-5xl font-black">Auctions</h1>
      <Suspense fallback={<p>Checking inventory…</p>}>
        <Manager {...props} />
      </Suspense>
    </main>
  );
}
async function Manager({ searchParams }: Props) {
  const { user, store } = await requireStore(),
    db = getDb();
  if (!(await access(db, user.id))?.auctioneer)
    return (
      <Link href="/account?tab=apply" className={lineButton}>
        Request vendor access
      </Link>
    );
  const { error, published, page } = await searchParams;
  const offset = Math.max(0, Math.min(10000, Number(page) | 0)) * 40;
  const inventory = (
    await listStock(db, store.id, { inStock: true, limit: MAX_ACTIVE_LISTINGS })
  ).filter((item) => item.qty === 1 && !item.inEvent && !item.held);
  const [auctions, timeZone] = await Promise.all([
    lots(db, { owner: user.id, viewer: user.id, offset }),
    sellerTimeZone(),
  ]);
  const date = (d: Date) =>
    new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(d) +
    " (" +
    timeZone +
    ")";
  return (
    <>
      {typeof error === "string" && <p role="alert">{error.slice(0, 100)}</p>}
      {published && (
        <p role="status">
          Auction published. Open the auction to share its link.
        </p>
      )}
      {auctions.length > 0 && (
        <h2 className="text-2xl font-bold">Your auctions</h2>
      )}
      {auctions.map(async (a) => {
        const contact =
          a.phase === "won" && !a.resolution
            ? await winnerContact(db, user.id, a.id)
            : null;
        return (
          <section key={a.id} className="grid gap-3 border-y py-5">
            <Link
              className="underline text-xl font-bold"
              href={"/account/auction/" + a.id}
            >
              {a.title} ↗
            </Link>
            <p>
              {a.resolution ?? a.phase} · {price(a, a.amount ?? a.opening)} ·{" "}
              {a.seq ?? 0} bids · {date(a.ends)}
            </p>
            {contact && (
              <p>
                Winner · {contact} · Arrange handoff by{" "}
                {a.deadline && date(a.deadline)} · {a.reference}
              </p>
            )}
            {((!a.result && !a.seq) || contact) && (
              <AuctionResolution id={a.id} winner={!!contact} />
            )}
          </section>
        );
      })}
      <details
        open={!auctions.length}
        className="rounded-xl border border-border p-4"
      >
        <summary className="cursor-pointer text-xl font-bold">
          New auction
        </summary>
        <div className="mt-4">
          {store.suspendedAt ? (
            <p>Store suspended</p>
          ) : store.sellingMode !== "online" || store.state !== "open" ? (
            <p>Open your store in online mode before publishing.</p>
          ) : !inventory.length ? (
            <Link href="/dashboard/inventory" className={lineButton}>
              Add a single-copy item to your inventory
            </Link>
          ) : (
            <AuctionForm
              items={inventory.map((i) => ({
                id: i.id,
                label: [
                  i.name,
                  i.setName,
                  i.number && "#" + i.number,
                  i.condition,
                  i.grade,
                ]
                  .filter(Boolean)
                  .join(" · "),
              }))}
            />
          )}
        </div>
      </details>
      {offset > 0 && <Link href={"?page=" + (offset / 40 - 1)}>Previous</Link>}
      {auctions.length === 40 && (
        <Link href={"?page=" + (offset / 40 + 1)}>Next</Link>
      )}
    </>
  );
}
