import { ChevronRight, Sparkle, Layers } from "lucide-react";
import Link from "next/link";
import { AuctionArt } from "@/components/auction-art";
import { LocalTime } from "@/components/local-time";
import Image from "next/image";
import type { PublicLot } from "@/lib/auctions";
import { price } from "@/lib/bid-money";
import { TicketButton } from "@/components/ticket-button";
import { sections } from "./navigation";

const empty = {
  bids: [
    "No bids yet",
    "Place your first bid to track it here and see when you’re outbid.",
  ],
  watchlist: [
    "Your watchlist is empty",
    "Tap the heart on an auction to save it here.",
  ],
  orders: [
    "No orders yet.",
    "Signed-in purchases and auction wins will appear here.",
  ],
};
export function EmptyActivity({ tab }: { tab: keyof typeof empty }) {
  const Icon = sections[tab].icon;
  const [title, body] = empty[tab];
  return (
    <div className="grid justify-items-center rounded-[16px] border border-white/10 bg-[radial-gradient(ellipse_at_top,rgba(247,124,16,0.085),transparent_70%)] bg-surface px-5 py-10 text-center sm:py-16">
      <div
        aria-hidden
        className="relative mb-6 grid h-20 w-32 place-items-center text-brand-text"
      >
        {[-22, 22].map((angle) => (
          <div
            key={angle}
            className="absolute h-16 w-12 origin-bottom rounded-[8px] border border-brand/40 bg-[#352419]"
            style={{ transform: "rotate(" + angle + "deg)" }}
          />
        ))}
        <div className="relative grid h-[72px] w-[52px] place-items-center rounded-[9px] border border-brand bg-[#241a14] shadow-lg">
          <Icon size={25} />
        </div>
        <Sparkle className="absolute right-0 top-0 fill-current" size={15} />
        <Sparkle className="absolute left-1 top-3 fill-current" size={10} />
      </div>
      <h2 className="font-display text-3xl font-extrabold">{title}</h2>
      <p className="mt-3 mb-6 max-w-[38ch] text-sm text-muted-foreground">
        {body}
      </p>
      <TicketButton href={tab === "orders" ? "/" : "/#auctions"}>
        {tab === "orders" ? "Browse marketplace" : "Explore auctions"}
      </TicketButton>
    </div>
  );
}

function activityStatus(r: PublicLot) {
  if (r.offered) return "Offer waiting";
  if (r.pendingOffer) return "Awaiting reply";
  if (r.resolution === "released" || r.resolution === "expired")
    return "Released";
  if (r.phase === "cancelled") return "Cancelled";
  if (r.leading && r.phase === "won") return "You won";
  if (r.phase === "won" || r.phase === "unsold") return "Ended";
  if (r.leading) return "Leading";
  if (r.played) return "Outbid";
  return { scheduled: "Scheduled", live: "Live", closing: "Closing" }[r.phase];
}
export function AuctionRow({ lot: r }: { lot: PublicLot }) {
  return (
    <Link
      href={"/account/auction/" + r.id}
      className="flex items-center gap-3 rounded-[14px] border border-white/10 bg-surface p-4 transition-colors hover:border-brand/60"
    >
      {r.image ? (
        <AuctionArt id={r.id}>
          <Image
            src={r.image}
            unoptimized
            alt=""
            width={48}
            height={66}
            className="h-16 w-12 shrink-0 object-contain"
          />
        </AuctionArt>
      ) : (
        <Layers
          aria-hidden
          size={26}
          className="shrink-0 text-muted-foreground"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <strong>{r.title}</strong>
          <p className="text-sm text-muted-foreground">{r.name}</p>
          {(r.phase === "live" ||
            r.phase === "scheduled" ||
            ((r.leading || r.offered) && r.deadline && !r.resolution)) && (
            <p className="text-sm text-muted-foreground">
              {r.phase === "scheduled"
                ? "Starts"
                : (r.leading || r.offered) && r.deadline && !r.resolution
                  ? r.offered
                    ? "Reply by"
                    : "Handoff by"
                  : "Ends"}{" "}
              <LocalTime
                value={
                  r.phase === "scheduled"
                    ? r.starts
                    : (r.leading || r.offered) && r.deadline && !r.resolution
                      ? r.deadline
                      : r.ends
                }
              />
            </p>
          )}
        </div>
        <div className="sm:text-right">
          <strong className="tabular-nums [overflow-wrap:anywhere]">
            {price(r, r.amount ?? r.opening)}
          </strong>
          <p
            className={
              r.leading && r.phase !== "cancelled"
                ? "text-sm text-success"
                : "text-sm text-muted-foreground"
            }
          >
            {activityStatus(r)}
            {r.resolution &&
              " · " +
                {
                  handed: "Collected",
                  expired: "Expired",
                  released: "Released",
                }[r.resolution]}
          </p>
        </div>
      </div>
      <ChevronRight
        size={18}
        aria-hidden
        className="shrink-0 text-muted-foreground"
      />
    </Link>
  );
}
