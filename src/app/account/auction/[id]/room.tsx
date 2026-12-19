"use client";
import Link from "next/link";
import Image from "next/image";
import { Heart } from "lucide-react";
import { useCallback, useEffect, useState, useTransition, useRef } from "react";
import type { PublicLot } from "@/lib/auctions";
import { price, decimal, minor, bidTerms } from "@/lib/bid-money";
import { follow, place } from "../../actions";
import { lineButton, TicketButton } from "@/components/ticket-button";
const stamp = (d: Date | string) => new Date(d).toUTCString();
export function Room({
  initial,
  signed,
}: {
  initial: PublicLot;
  signed: boolean;
}) {
  const [lot, setLot] = useState({ ...initial, signed }),
    [note, message] = useState(""),
    [disconnected, offline] = useState(false);
  const [elapsed, tick] = useState(0),
    [value, change] = useState<string | null>(null),
    [busy, start] = useTransition();
  const [savedOverride, setSavedOverride] = useState<boolean | null>(null);
  const [watchBusy, setWatchBusy] = useState(false);
  const saved = savedOverride ?? lot.saved;
  const [confirm, review] = useState<{
    attempt: string;
    amount: number;
  } | null>(null);
  const confirmFocus = useRef<HTMLElement>(null),
    bidInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (confirm) confirmFocus.current?.focus();
  }, [confirm]);
  const read = useCallback(async () => {
    try {
      const r = await fetch("/api/auction/" + initial.id, {
        cache: "no-store",
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      setLot((old) => (data.now >= old.now ? { ...old, ...data } : old));
      tick(0);
      offline(false);
    } catch {
      offline(true);
    }
  }, [initial.id]);
  useEffect(() => {
    const base = performance.now();
    const pulse = () => tick(Math.floor((performance.now() - base) / 1000));
    const timer = setInterval(pulse, 1000);
    return () => clearInterval(timer);
  }, [lot.now]);
  useEffect(() => {
    const update = () => {
      if (!document.hidden) void read();
    };
    const done =
      lot.phase === "cancelled" || lot.phase === "unsold" || !!lot.resolution;
    const timer = done
      ? undefined
      : setInterval(
          update,
          disconnected ? 8000 : lot.phase === "won" ? 30000 : 3000,
        );
    window.addEventListener("focus", update);
    window.addEventListener("online", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
      window.removeEventListener("online", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [read, disconnected, lot.phase, lot.resolution]);
  const live = lot.phase === "live",
    upcoming = lot.phase === "scheduled";
  const seconds = Math.max(
    0,
    Math.ceil((+new Date(upcoming ? lot.starts : lot.ends) - lot.now) / 1000) -
      elapsed,
  );
  const amount = value ?? (lot.next ? decimal(lot.next, lot.scale) : "");
  const link = "/join?next=" + encodeURIComponent("/account/auction/" + lot.id);
  const status =
    lot.phase === "won"
      ? lot.leading
        ? "You won"
        : "Sold"
      : live
        ? lot.leading
          ? "You’re leading"
          : lot.played
            ? "You’ve been outbid"
            : "Live"
        : lot.phase;
  function submit() {
    if (!confirm) return;
    start(async () => {
      try {
        const result = await place({
          id: lot.id,
          attempt: confirm.attempt,
          currency: lot.currency,
          amount: decimal(confirm.amount, lot.scale),
          terms: bidTerms,
        });
        message(result.error ?? "Bid accepted · " + price(lot, confirm.amount));
        review(null);
        change(null);
      } catch {
        message(
          "Connection interrupted. Check your bid or retry this same confirmation.",
        );
      }
      await read();
    });
  }
  return (
    <article className="grid min-w-0 gap-5 md:grid-cols-2 md:gap-8">
      <div className="grid min-w-0 gap-3 md:hidden">
        <Link href={"/" + lot.slug} className="text-sm underline">
          {lot.name}
        </Link>
        <h1 className="font-display text-4xl leading-[1.05] font-black [overflow-wrap:anywhere]">
          {lot.title}
        </h1>
        <p role="status" className="font-bold text-brand capitalize">
          {status} {lot.resolution && " · " + lot.resolution}
        </p>
        {(live || upcoming) && (
          <p className="num text-sm">
            {upcoming ? "Starts" : "Ends"} in {Math.floor(seconds / 3600)}h{" "}
            {Math.floor(seconds / 60) % 60}m {seconds % 60}s ·{" "}
            {stamp(upcoming ? lot.starts : lot.ends)}
          </p>
        )}
        <div className="rounded-xl border border-border p-4">
          <p>
            {lot.seq ? "High bid" : "Starting bid"} · {lot.seq ?? 0} bids
          </p>
          <strong className="font-display text-3xl leading-tight font-black tabular-nums [overflow-wrap:anywhere]">
            {price(lot, lot.amount ?? lot.opening)}
          </strong>
          <p className="text-sm">
            Minimum increase {price(lot, lot.increment)}
          </p>
        </div>
      </div>
      <div className="min-w-0 md:col-start-1 md:row-start-1">
        <div className="bg-surface rounded-xl p-7 grid place-items-center">
          {lot.image ? (
            <Image
              src={lot.image}
              alt={lot.title}
              width={360}
              height={504}
              unoptimized
              className="max-h-[30vh] w-auto object-contain md:max-h-[55vh]"
            />
          ) : (
            <p className="py-16">No photo supplied</p>
          )}
        </div>
        <button
          className={lineButton + " mt-4 w-full"}
          aria-pressed={saved}
          aria-busy={watchBusy}
          disabled={watchBusy}
          onClick={async () => {
            const next = !saved;
            if (lot.signed) setSavedOverride(next);
            setWatchBusy(true);
            try {
              if (await follow(lot.id, next)) {
                message(next ? "Saved to watchlist" : "Removed from watchlist");
                await read();
              } else message("Couldn't update your watchlist. Try again.");
            } catch {
              message("Couldn't confirm the watchlist update. Reconnecting.");
              await read();
            } finally {
              setSavedOverride(null);
              setWatchBusy(false);
            }
          }}
        >
          <Heart
            aria-hidden
            size={19}
            className={saved ? "fill-current" : ""}
          />
          {saved ? "Watching" : "Watch auction"}
        </button>
      </div>
      <div className="grid min-w-0 gap-4 content-start">
        <div className="hidden gap-4 md:grid">
          <Link href={"/" + lot.slug} className="underline">
            {lot.name}
          </Link>
          <h1 className="font-display text-5xl font-black break-words">
            {lot.title}
          </h1>
          <p role="status" className="font-bold text-brand capitalize">
            {status} {lot.resolution && " · " + lot.resolution}
          </p>
          {(live || upcoming) && (
            <p>
              {upcoming ? "Starts" : "Ends"} in {Math.floor(seconds / 3600)}h{" "}
              {Math.floor(seconds / 60) % 60}m {seconds % 60}s ·{" "}
              {stamp(upcoming ? lot.starts : lot.ends)}
            </p>
          )}
          <div className="rounded-xl border p-5">
            <p>
              {lot.seq ? "High bid" : "Starting bid"} · {lot.seq ?? 0} bids
            </p>
            <strong className="font-display text-4xl font-black tabular-nums [overflow-wrap:anywhere]">
              {price(lot, lot.amount ?? lot.opening)}
            </strong>
            <p>Minimum increase {price(lot, lot.increment)}</p>
          </div>
        </div>
        {lot.description && <p className="max-w-[65ch]">{lot.description}</p>}
        {lot.reference && (
          <p>
            Reference {lot.reference}{" "}
            {lot.deadline &&
              !lot.resolution &&
              " · Arrange handoff by " + stamp(lot.deadline)}
          </p>
        )}
        {disconnected && <p role="alert">Reconnecting…</p>}
        {note && (
          <p
            key={note}
            role="status"
            className="auction-pop rounded-lg bg-surface p-3 font-bold"
          >
            {note}
          </p>
        )}
        {(live || upcoming) && (
          <>
            <p className="text-sm">
              Bids are final. A late bid restores 30 seconds, up to{" "}
              {stamp(new Date(+new Date(lot.originalEnd) + 300000))}. If you
              win, we share your verified email with {lot.name} to arrange
              handoff.{" "}
              <Link className="underline" href="/terms">
                Terms
              </Link>
            </p>
            {!lot.signed ? (
              <Link href={link} className={lineButton}>
                Sign in to bid
              </Link>
            ) : lot.owner ? (
              <Link href="/dashboard/auctions" className={lineButton}>
                Manage auction
              </Link>
            ) : live && !lot.leading && lot.next && seconds > 0 ? (
              confirm ? (
                <div className="auction-pop grid gap-3 rounded-lg bg-surface p-4">
                  <strong ref={confirmFocus} tabIndex={-1}>
                    Confirm your bid
                  </strong>
                  <TicketButton
                    disabled={busy || disconnected || confirm.amount < lot.next}
                    onClick={submit}
                  >
                    Confirm {price(lot, confirm.amount)}
                  </TicketButton>
                  {confirm.amount < lot.next && (
                    <p>The minimum changed. Review a new bid.</p>
                  )}
                  <button
                    className={lineButton}
                    disabled={busy}
                    onClick={() => {
                      review(null);
                      requestAnimationFrame(() => bidInput.current?.focus());
                    }}
                  >
                    Go back
                  </button>
                </div>
              ) : (
                <form
                  className="grid gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const n = minor(amount, lot.scale);
                    if (!n || !lot.next || n < lot.next) {
                      message(
                        "Enter at least " +
                          price(lot, lot.next ?? 0) +
                          " with no more than " +
                          lot.scale +
                          " decimals.",
                      );
                      return;
                    }
                    message("");
                    review({ attempt: crypto.randomUUID(), amount: n });
                  }}
                >
                  <label>
                    Your bid in {lot.currency}
                    <input
                      className="w-full border rounded-lg mt-2 p-3"
                      inputMode="decimal"
                      required
                      ref={bidInput}
                      value={amount}
                      onChange={(e) => change(e.target.value)}
                    />
                  </label>
                  <TicketButton type="submit" disabled={busy || disconnected}>
                    Review bid
                  </TicketButton>
                </form>
              )
            ) : null}
          </>
        )}
        <Link href="/account?tab=bids" className="underline">
          My bids
        </Link>
      </div>
    </article>
  );
}
