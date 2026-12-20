"use client";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { ConditionGallery } from "./condition-gallery";
import { Heart } from "lucide-react";
import { useCallback, useEffect, useState, useTransition, useRef } from "react";
import type { PublicLot } from "@/lib/auctions";
import { cap, price, decimal, minor, bidTerms } from "@/lib/bid-money";
import { follow, place, offerReply } from "../../actions";
import { lineButton, TicketButton } from "@/components/ticket-button";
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
  const [decision, decide] = useState<boolean | null>(null);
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
  const [streaming, connected] = useState(false);
  const [extension, extend] = useState(0);
  const lastEnd = useRef(+new Date(initial.ends));
  const lastRead = useRef(initial.now);
  const read = useCallback(async () => {
    try {
      const r = await fetch("/api/auction/" + initial.id, {
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (data.now < lastRead.current) return;
      lastRead.current = data.now;
      const end = +new Date(data.ends);
      if (end > lastEnd.current)
        extend(Math.ceil((end - lastEnd.current) / 1000));
      lastEnd.current = end;
      setLot((old) => ({ ...old, ...data }));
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
      : setInterval(update, disconnected ? 4000 : streaming ? 15000 : 3000);
    window.addEventListener("focus", update);
    window.addEventListener("online", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
      window.removeEventListener("online", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [read, disconnected, lot.phase, lot.resolution, streaming]);
  useEffect(() => {
    if (!extension) return;
    const t = setTimeout(() => extend(0), 5000);
    return () => clearTimeout(t);
  }, [extension]);
  useEffect(() => {
    if (
      lot.resolution ||
      lot.phase === "cancelled" ||
      lot.phase === "unsold" ||
      typeof EventSource === "undefined"
    )
      return;
    const stream = new EventSource("/api/live/auction/" + lot.id);
    let refresh: ReturnType<typeof setTimeout> | undefined;
    stream.onmessage = () => {
      connected(true);
      if (!refresh)
        refresh = setTimeout(() => {
          refresh = undefined;
          if (!document.hidden) void read();
        }, 75);
    };
    stream.onerror = () => connected(false);
    return () => {
      clearTimeout(refresh);
      stream.close();
    };
  }, [lot.id, lot.phase, lot.resolution, read]);
  const live = lot.phase === "live",
    upcoming = lot.phase === "scheduled";
  const seconds = Math.max(
    0,
    Math.ceil((+new Date(upcoming ? lot.starts : lot.ends) - lot.now) / 1000) -
      elapsed,
  );
  useEffect(() => {
    if ((live || upcoming) && seconds === 0) void read();
  }, [live, upcoming, seconds, read]);
  const amount = value ?? (lot.next ? decimal(lot.next, lot.scale) : "");
  const link = "/join?next=" + encodeURIComponent("/account/auction/" + lot.id);
  const status = lot.offered
    ? "Your second-chance offer"
    : lot.pendingOffer
      ? "Awaiting runner-up"
      : lot.resolution === "expired" || lot.resolution === "released"
        ? "Released"
        : lot.phase === "won"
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
    <article className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 [overflow-wrap:anywhere] md:grid-cols-2 md:gap-x-8">
      <div className="grid min-w-0 gap-2 md:col-start-2">
        <Link
          href={"/" + lot.slug}
          className="inline-flex min-h-11 items-center justify-self-start text-sm underline"
        >
          {lot.name}
        </Link>
        <h1 className="font-display text-3xl font-black leading-tight md:text-5xl">
          {lot.title}
        </h1>
        <p role="status" className="font-bold text-brand-text capitalize">
          {status} {lot.resolution === "handed" && " · Handed over"}
        </p>
        {extension > 0 && (
          <p className="auction-pop text-brand-text" role="status">
            Auction extended by {extension}s
          </p>
        )}
        {(live || upcoming) && (
          <p className="text-sm tabular-nums">
            {upcoming ? "Starts" : "Ends"} in {Math.floor(seconds / 3600)}h{" "}
            {String(Math.floor(seconds / 60) % 60).padStart(2, "0")}m{" "}
            {String(seconds % 60).padStart(2, "0")}s ·{" "}
            <LocalTime value={upcoming ? lot.starts : lot.ends} />
          </p>
        )}
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-3 rounded-xl border border-border bg-surface p-3 md:contents">
        <div className="min-w-0 tabular-nums md:col-start-2 md:row-start-2 md:rounded-xl md:bg-surface md:p-5">
          <p>
            {lot.secondChance
              ? "Runner-up bid"
              : lot.seq
                ? "High bid"
                : "Starting bid"}{" "}
            · {lot.seq ?? 0} {lot.seq === 1 ? "bid" : "bids"}
          </p>
          <strong
            key={lot.amount}
            className="auction-pop font-display text-2xl leading-tight font-black md:text-4xl"
          >
            {price(lot, lot.amount ?? lot.opening)}
          </strong>
          <p className="text-sm">
            Minimum increase {price(lot, lot.increment)}
          </p>
        </div>
        <div className="min-w-0 md:col-start-1 md:row-start-1 md:row-span-3 md:rounded-xl md:bg-surface md:p-7">
          <ConditionGallery
            id={lot.id}
            title={lot.title}
            front={lot.image}
            back={lot.backImage}
          />
        </div>
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 md:col-start-2 md:row-start-3">
        {lot.description && <p className="max-w-[65ch]">{lot.description}</p>}
        {lot.offered && lot.deadline && (
          <section className="grid gap-2 rounded-lg bg-surface p-4">
            <h2 className="text-lg font-bold">
              Accept for {price(lot, lot.amount!)}?
            </h2>
            <p>
              Reply by <LocalTime value={lot.deadline} />. Accepting shares your
              verified email with the seller and commits you to your last bid.
              Declining releases the card.
            </p>
            {decision === null ? (
              ["Accept offer", "Decline offer"].map((label, i) => (
                <button
                  key={label}
                  disabled={busy || disconnected}
                  className={lineButton}
                  onClick={() => decide(i === 0)}
                >
                  {label}
                </button>
              ))
            ) : (
              <>
                <p role="alert">
                  {decision
                    ? "Accepting commits you to " +
                      price(lot, lot.amount!) +
                      " and shares your email."
                    : "Declining releases this card immediately."}
                </p>
                <TicketButton
                  disabled={busy || disconnected}
                  onClick={() =>
                    start(async () => {
                      const ok = await offerReply(lot.id, decision).catch(
                        () => false,
                      );
                      message(
                        ok
                          ? decision
                            ? "Offer accepted"
                            : "Offer declined"
                          : "Could not confirm. Check the offer status.",
                      );
                      decide(null);
                      await read();
                    })
                  }
                >
                  {decision ? "Confirm acceptance" : "Confirm decline"}
                </TicketButton>
                <button
                  className={lineButton}
                  disabled={busy}
                  onClick={() => decide(null)}
                >
                  Go back
                </button>
              </>
            )}
          </section>
        )}
        {lot.reference && !lot.pendingOffer && (
          <p>
            Reference {lot.reference}{" "}
            {lot.deadline && !lot.resolution && (
              <>
                {" "}
                · Arrange handoff by <LocalTime value={lot.deadline} />
              </>
            )}
          </p>
        )}
        {disconnected ? (
          <p role="alert">Reconnecting… Bidding paused until prices refresh.</p>
        ) : (
          live && (
            <p className="text-xs text-muted-foreground">
              {streaming ? "Live updates" : "Checking for bids every 3 seconds"}
            </p>
          )
        )}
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
              <LocalTime
                value={new Date(+new Date(lot.originalEnd) + 300000)}
              />
              . If you win, we share your verified email with {lot.name} to
              arrange handoff.{" "}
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
                  {confirm.amount < lot.next && (
                    <div role="alert" className="grid gap-2">
                      <p>
                        The minimum changed. Review the updated price before
                        bidding.
                      </p>
                      <button
                        disabled={busy || disconnected}
                        className={lineButton}
                        onClick={() =>
                          review({
                            amount: lot.next!,
                            attempt: crypto.randomUUID(),
                          })
                        }
                      >
                        Review {price(lot, lot.next)}
                      </button>
                    </div>
                  )}
                  <TicketButton
                    disabled={busy || disconnected || confirm.amount < lot.next}
                    onClick={submit}
                  >
                    Confirm {price(lot, confirm.amount)}
                  </TicketButton>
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
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 5].map((n) => {
                      const suggested = lot.next! + (n - 1) * lot.increment;
                      return (
                        suggested <= cap && (
                          <button
                            key={n}
                            type="button"
                            className="min-h-11 rounded-lg border border-border-strong p-1 text-sm font-semibold tabular-nums hover:bg-surface [overflow-wrap:anywhere]"
                            aria-label={"Set bid to " + price(lot, suggested)}
                            onClick={() => {
                              change(decimal(suggested, lot.scale));
                              bidInput.current?.focus();
                            }}
                          >
                            {price(lot, suggested).slice(4)}
                          </button>
                        )
                      );
                    })}
                  </div>
                  <TicketButton type="submit" disabled={busy || disconnected}>
                    Review bid
                  </TicketButton>
                </form>
              )
            ) : null}
          </>
        )}
        {!!lot.history.length && (
          <section
            aria-label="Recent bids"
            className="grid gap-2 border-t border-border pt-4"
          >
            <h2 className="font-bold">Recent bids</h2>
            <ol className="divide-y divide-border">
              {lot.history.map((h) => (
                <li
                  key={h.seq}
                  className="flex flex-wrap justify-between items-baseline gap-1 py-2 tabular-nums"
                >
                  <span>
                    {h.mine
                      ? "You"
                      : h.alias
                        ? "Bidder " + h.alias
                        : "Former bidder"}
                  </span>
                  <strong>{price(lot, h.amount)}</strong>
                  <span className="w-full text-xs text-muted-foreground">
                    <LocalTime value={h.at} />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {lot.signed ? (
          <button
            className={lineButton + " w-full"}
            aria-pressed={saved}
            aria-busy={watchBusy}
            disabled={watchBusy}
            onClick={async () => {
              const next = !saved;
              setSavedOverride(next);
              setWatchBusy(true);
              try {
                if (await follow(lot.id, next)) {
                  setLot((old) => ({ ...old, saved: next }));
                  message(
                    next ? "Saved to watchlist" : "Removed from watchlist",
                  );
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
        ) : (
          <Link href={link} className={lineButton}>
            Sign in to watch
          </Link>
        )}
        <Link
          href="/account?tab=bids"
          className="inline-flex min-h-11 items-center underline"
        >
          My bids
        </Link>
      </div>
    </article>
  );
}
