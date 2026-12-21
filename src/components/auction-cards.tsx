"use client";
import { AuctionPhoto } from "./auction-photo";
import { rememberAuction } from "./auction-preview";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, BadgeCheck, Clock3, ImageOff } from "lucide-react";
import type { PublicLot } from "@/lib/auctions";
import { price } from "@/lib/bid-money";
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
  const upcoming = lot.phase === "scheduled";
  const end = upcoming ? lot.starts : lot.ends;
  const seconds = Math.ceil((+new Date(end) - now) / 1000);
  if (seconds <= 0) return upcoming ? "Starting" : "Closing";
  return (
    (upcoming ? "Starts in " : "Ends in ") +
    [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":")
  );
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

export function AuctionCards<T extends Preview>({
  lots,
  watch,
}: {
  lots: T[];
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
      if (!document.hidden) router.refresh();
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
    <div className={watch ? "lot-market" : "lot-shop"}>
      {lots.map((lot) => (
        <article className="lot-card" key={lot.id}>
          <Link
            className="lot-open"
            href={"/account/auction/" + lot.id}
            onClick={(event) =>
              rememberAuction({
                id: lot.id,
                title: lot.title,
                price: price(lot, lot.amount ?? lot.opening),
                image:
                  event.currentTarget.querySelector("img")?.currentSrc ?? "",
              })
            }
          >
            <span className="lot-photo">
              <Photo lot={lot} />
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
              <span className="lot-action">
                View auction <ArrowRight size={18} aria-hidden />
              </span>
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
