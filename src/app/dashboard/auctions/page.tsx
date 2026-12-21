import { Monitor, Remaining } from "./monitor";
import { Suspense } from "react";
import Link from "next/link";
import { getDb } from "@/db";
import { requireStore, sellerTimeZone } from "@/lib/session";
import { access } from "@/lib/access";
import { lots, winnerContact } from "@/lib/auctions";
import { z } from "zod";
import { auctionOptions } from "./options";
import { ChevronLeft, Plus } from "lucide-react";
import { price } from "@/lib/bid-money";
import { lineButton } from "@/components/ticket-button";
import { AuctionForm } from "./auction-form";
import { AuctionResolution } from "./resolution";
type Props = PageProps<"/dashboard/auctions">;
export default function Auctions(props: Props) {
  return (
    <main className="w-full min-w-0 max-w-3xl mx-auto px-4 py-6 grid grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <Link
        className="inline-flex min-h-11 items-center gap-1 justify-self-start text-sm font-semibold hover:underline"
        href="/dashboard/inventory"
      >
        <ChevronLeft aria-hidden size={17} />
        Inventory
      </Link>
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
  const { error, published, page, item, expired } = await searchParams;
  const chosen = z.uuid().safeParse(item);
  const offset = Math.max(0, Math.min(10000, Number(page) | 0)) * 40;
  const [inventory, selection, auctions, timeZone] = await Promise.all([
    auctionOptions(db, store.id),
    chosen.success ? auctionOptions(db, store.id, { id: chosen.data }) : [],
    lots(db, { owner: user.id, viewer: user.id, offset, limit: 41 }),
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
      <Monitor />
      {typeof error === "string" && <p role="alert">{error.slice(0, 100)}</p>}
      {typeof published === "string" &&
        z.uuid().safeParse(published).success && (
          <p role="status">
            Auction published.{" "}
            <Link className="underline" href={"/account/auction/" + published}>
              Open the auction to share its link.
            </Link>
          </p>
        )}
      <details
        key={String(item ?? published ?? "new")}
        id="new-auction"
        open={!!item || (!auctions.length && offset === 0)}
        className="group min-w-0 scroll-mt-4 rounded-xl border border-border-strong bg-surface"
      >
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-lg font-bold">
          New auction{" "}
          <Plus
            aria-hidden
            className="text-brand-text transition-transform group-open:rotate-45 motion-reduce:transition-none"
            size={20}
          />
        </summary>
        {item && !selection.length && (
          <p role="alert" className="p-4">
            That item is no longer available. Select another item or check
            Inventory.
          </p>
        )}
        {store.suspendedAt ? (
          <p className="p-4">Store suspended</p>
        ) : store.sellingMode !== "online" || store.state !== "open" ? (
          <div className="grid gap-3 p-4">
            {selection[0] && <strong>{selection[0].label}</strong>}
            <p>
              Open your store in online mode before publishing. Then return to
              Inventory and choose Auction.
            </p>
            <Link
              href={
                store.sellingMode !== "online"
                  ? "/dashboard/settings/table"
                  : "/dashboard"
              }
              className={lineButton}
            >
              {store.sellingMode !== "online"
                ? "Set up online selling"
                : "Go to store controls"}
            </Link>
          </div>
        ) : !inventory.length ? (
          <div className="grid gap-3 p-4">
            <p>
              Choose a visible item with stock and no holds, claims or other
              auctions.
            </p>
            <Link href="/dashboard/inventory" className={lineButton}>
              View inventory
            </Link>
          </div>
        ) : (
          <AuctionForm
            items={inventory}
            initial={selection[0]}
            storeId={store.id}
          />
        )}
      </details>
      {expired && (
        <p role="alert">
          The handoff deadline passed. Stock was unchanged. If the buyer
          received their copy,{" "}
          <Link className="underline" href="/dashboard/inventory">
            check and correct Inventory
          </Link>
          .
        </p>
      )}
      {auctions.length > 0 && (
        <h2 className="text-2xl font-bold">Your auctions</h2>
      )}
      {auctions.slice(0, 40).map(async (a) => {
        const contact =
          a.phase === "won" && !a.resolution
            ? await winnerContact(db, user.id, a.id)
            : null;
        return (
          <section
            key={a.id}
            className="grid min-w-0 gap-3 rounded-xl border border-border bg-surface p-4 tabular-nums"
          >
            <Link
              className="underline text-xl font-bold"
              href={"/account/auction/" + a.id}
            >
              {a.title} ↗
            </Link>
            <p>
              {a.pendingOffer
                ? "Awaiting runner-up"
                : a.resolution === "released"
                  ? "Unclaimed"
                  : (a.resolution ?? a.phase)}{" "}
              · {price(a, a.amount ?? a.opening)} · {a.seq ?? 0} bids ·{" "}
              {a.result ? "Ended" : "Ends"} {date(a.ends)}
              {a.phase === "live" && (
                <>
                  {" "}
                  · <Remaining key={a.now} now={a.now} end={+a.ends} />
                </>
              )}
            </p>
            {a.phase === "live" && a.highBidderName && (
              <p className="text-sm">
                Leading bidder ·{" "}
                <bdi className="font-semibold [overflow-wrap:anywhere]">
                  {a.highBidderName}
                </bdi>
              </p>
            )}
            {a.pendingOffer && a.deadline && (
              <p>Offer expires {date(a.deadline)}</p>
            )}
            {a.released && a.resolution !== "handed" && (
              <div className="flex flex-wrap gap-3">
                <Link
                  className={lineButton}
                  href={
                    "/dashboard/auctions?item=" + a.listingId + "#new-auction"
                  }
                >
                  Relist from inventory
                </Link>
                <Link className={lineButton} href="/dashboard/inventory">
                  Check inventory
                </Link>
              </div>
            )}
            {contact && (
              <p>
                Winner · {contact} · Arrange handoff by{" "}
                {a.deadline && date(a.deadline)} · {a.reference}
              </p>
            )}
            {((!a.result && !a.seq) || contact) && (
              <AuctionResolution
                key={a.reference ?? a.id}
                id={a.id}
                reference={a.reference}
                offerPrice={
                  !a.secondChance && a.runnerAmount
                    ? price(a, a.runnerAmount)
                    : null
                }
                winner={!!contact}
              />
            )}
          </section>
        );
      })}

      {offset > 0 && <Link href={"?page=" + (offset / 40 - 1)}>Previous</Link>}
      {auctions.length > 40 && (
        <Link href={"?page=" + (offset / 40 + 1)}>Next</Link>
      )}
    </>
  );
}
