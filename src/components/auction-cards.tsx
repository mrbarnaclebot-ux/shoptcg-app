"use client";
import { AuctionPhoto } from "./auction-photo";
import { rememberAuction } from "./auction-preview";
import Link, { useLinkStatus } from "next/link";
import { rememberGridPosition } from "@/app/[slug]/item/loading-art";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, BadgeCheck, Clock3, ImageOff } from "lucide-react";
import type { PublicLot } from "@/lib/auctions";
import { auctionClock, price } from "@/lib/bid-money";
import { AuctionArt } from "./auction-art";
import "./auction-cards.css";

type Preview = Pick<
  PublicLot,
  | "id"
  | "title"
  | "image"
  | "description"
  | "now"
  | "phase"
  | "starts"
  | "ends"
  | "opening"
  | "amount"
  | "currency"
  | "scale"
  | "seq"
  | "slug"
  | "name"
>;

function remaining(lot: Preview, now: number) {
  if (lot.phase === "won") return "Awaiting handoff";
  const upcoming = lot.phase === "scheduled";
  const end = upcoming ? lot.starts : lot.ends;
  const seconds = Math.ceil((+new Date(end) - now) / 1000);
  if (seconds <= 0) return upcoming ? "Starting" : "Closing";
  return (upcoming ? "Starts in " : "Ends in ") + auctionClock(seconds);
}

function Photo({ lot }: { lot: Preview }) {
  const [failed, setFailed] = useState(false);
  if (!lot.image || failed)
    return (
      <span className="lot-missing">
        <ImageOff aria-hidden />
        Photo unavailable
      </span>
    );
  return (
    <AuctionArt id={lot.id}>
      <AuctionPhoto
        sizes="(max-width: 600px) 70vw, 384px"
        src={lot.image}
        alt=""
        onError={() => setFailed(true)}
      />
    </AuctionArt>
  );
}

function OpenLabel() {
  const { pending } = useLinkStatus();
  return (
    <span className="lot-action" data-pending={pending || undefined}>
      {pending ? "Opening…" : "View auction"}{" "}
      <ArrowRight size={18} aria-hidden />
    </span>
  );
}

export function AuctionCards<T extends Preview>({
  lots,
  grid,
  watch,
}: {
  lots: T[];
  grid?: string;
  watch?: (lot: T) => ReactNode;
}) {
  const router = useRouter();
  const start = lots[0].now;
  const [now, setNow] = useState(start);
  useEffect(() => {
    const base = performance.now();
    const tick = setInterval(
      () => setNow(start + performance.now() - base),
      1000,
    );
    const refresh = () => {
      if (
        !document.hidden &&
        !document.querySelector(
          ".lot-action[data-pending], .lot-open:active, [data-browsing]",
        )
      )
        router.refresh();
    };
    const poll = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [start, router]);
  return (
    <div className={watch ? "lot-market" : `lot-shop ${grid}`}>
      {lots.map((lot) => (
        <article className="lot-card" key={lot.id}>
          <Link
            className="lot-open"
            id={"listing-lot-" + lot.id}
            href={"/account/auction/" + lot.id}
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                event.shiftKey ||
                event.button !== 0
              )
                return;
              if (grid) rememberGridPosition("lot-" + lot.id);
              rememberAuction({
                id: lot.id,
                title: lot.title,
                price: price(lot, lot.amount ?? lot.opening),
                image:
                  event.currentTarget.querySelector("img")?.currentSrc ?? "",
              });
            }}
          >
            <span className="lot-photo">
              <Photo lot={lot} />
              {grid && lot.phase === "live" && (
                <span className="lot-live">Live</span>
              )}
            </span>
            <span className="lot-info">
              <span className="lot-timing">
                <Clock3 size={16} aria-hidden />
                {remaining(lot, now)}
              </span>
              <span className="lot-title">{lot.title}</span>
              {lot.description && (
                <span className="lot-details">{lot.description}</span>
              )}
              <span className="lot-money">
                <span>
                  {lot.seq
                    ? "High bid · " +
                      lot.seq +
                      (lot.seq === 1 ? " bid" : " bids")
                    : "Starting bid"}
                </span>
                <strong>{price(lot, lot.amount ?? lot.opening)}</strong>
              </span>
              <OpenLabel />
            </span>
          </Link>
          {watch && (
            <>
              <Link className="lot-seller" href={"/" + lot.slug}>
                {lot.name}
                <BadgeCheck size={16} aria-label="Verified store" />
              </Link>
              {watch(lot)}
            </>
          )}
        </article>
      ))}
    </div>
  );
}
