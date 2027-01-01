"use client";

import { salePrice } from "@/lib/vendor-price";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Gavel } from "lucide-react";
import { CardThumb } from "@/components/card-thumb";
import { HangTag } from "@/components/hang-tag";
import { Stamp } from "@/components/stamp";
import { Stepper } from "@/components/stepper";
import { HatchTag, TapeHatch } from "@/components/tape-hatch";
import {
  daysBetween,
  gradeLabel,
  LANGUAGE_LABEL,
  shortDate,
  usd,
} from "@/lib/format";
import type { StockRow as Row } from "@/lib/listings";
import { toast } from "@/lib/toast";
import { underMarket } from "@/lib/vendor-price";
import { sellAction, stepQtyAction, updateListingAction } from "./actions";
import { Pick } from "./bulk";
import { EditPanel, restore } from "./edit-panel";

// Synced nightly, so two days without a new point means the sync is missing it.
const STALE_DAYS = 2;

/** One inventory item: the thumb, a hang-tag price, a stamp when it's a deal. */
export function StockRow(props: {
  row: Row;
  canAuction: boolean;
  price: number | null;
  discount: number | null;
  /** Just added from the catalog; its market price is on the way. */
  awaiting: boolean;
  today: string;
}) {
  const { row, price } = props;
  const [editing, setEditing] = useState(false);
  const [focusPrice, setFocusPrice] = useState(false);
  const removed = row.removedAt !== null;
  const off = removed
    ? "Removed"
    : !row.active
      ? "Hidden"
      : row.qty === 0
        ? "Sold out"
        : null;
  const thumb = (
    <CardThumb
      src={row.imageUrl}
      kind={row.kind}
      language={row.language}
      className="w-11"
    />
  );
  return (
    <li className="border-b border-border last:border-b-0">
      <div className="flex items-start pl-1 lg:items-center">
        <div className="mt-2 lg:mt-0">
          {row.inAuction ? (
            <span className="block size-11" />
          ) : (
            <Pick id={row.id} name={row.name} />
          )}
        </div>
        <div className="grid min-w-0 flex-1 grid-cols-[44px_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 py-3 pr-4 pl-2 lg:grid-cols-[44px_minmax(0,1fr)_3rem_minmax(12.5rem,max-content)_9rem_10rem] lg:items-center lg:gap-x-5">
          {off ? <TapeHatch label={off}>{thumb}</TapeHatch> : thumb}
          <div className="min-w-0">
            <Name row={row} price={price} />
            {props.discount &&
              price &&
              !off &&
              (!row.inEvent || row.inAuction) &&
              !row.fullyHeld && (
                <p className="text-sm font-bold text-brand-text">
                  Sale · USD {salePrice(price, props.discount)!.toFixed(2)}
                </p>
              )}
          </div>
          <span className="font-display hidden text-[0.95rem] font-extrabold tracking-[0.06em] text-muted-foreground lg:block">
            {LANGUAGE_LABEL[row.language]}
          </span>
          <div className="col-span-3 col-start-1 row-start-2 flex flex-wrap items-center gap-2 sm:col-span-2 sm:col-start-2 lg:col-span-1 lg:col-start-4 lg:row-start-1">
            {removed ? (
              <Restore row={row} />
            ) : (
              <>
                <Qty row={row} />
                {row.active &&
                  row.qty > 0 &&
                  price !== null &&
                  (!row.inEvent || (row.inAuction && row.free > 0)) && (
                    <Sell row={row} />
                  )}
              </>
            )}
          </div>
          <PriceTag
            {...props}
            onPrice={() => {
              setFocusPrice(true);
              setEditing(true);
            }}
          />
          {!removed && (
            <div className="col-start-2 col-span-2 row-start-3 flex flex-wrap items-center gap-2 lg:col-span-1 lg:col-start-6 lg:row-start-1 lg:justify-end">
              {props.canAuction &&
                !off &&
                (!row.inEvent || row.inAuction) &&
                (!row.free ? (
                  <span className="text-sm text-muted-foreground">
                    {row.inAuction ? "All copies reserved" : "On hold"}
                  </span>
                ) : (
                  <Link
                    href={"/dashboard/auctions?item=" + row.id + "#new-auction"}
                    prefetch={false}
                    aria-label={"Auction " + row.name}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border-strong px-2 text-sm font-semibold text-brand-text hover:bg-brand/10"
                  >
                    <Gavel aria-hidden size={16} />
                    Auction
                  </Link>
                ))}
              {row.inAuction ? (
                <Link
                  href={"/dashboard/auctions?listing=" + row.id}
                  className="inline-flex min-h-11 items-center font-semibold text-brand-text underline"
                >
                  Manage {row.auctionQty === 1 ? "auction" : "auctions"}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-expanded={editing}
                  onClick={() => {
                    setFocusPrice(false);
                    setEditing(!editing);
                  }}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 font-semibold underline decoration-brand decoration-[1.5px] underline-offset-[5px]"
                >
                  {editing ? "Close" : "Edit"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {editing && !removed && !row.inAuction && (
        <EditPanel
          row={row}
          focusPrice={focusPrice}
          onDone={() => setEditing(false)}
        />
      )}
    </li>
  );
}

function Name({ row, price }: { row: Row; price: number | null }) {
  const set = [row.setName, row.number].filter(Boolean).join(" ");
  const deal = underMarket(price, row.market);
  return (
    <div className="flex min-w-0 flex-col items-start gap-1 [overflow-wrap:anywhere]">
      {deal && <Stamp>{deal}% under market</Stamp>}
      <p
        lang={row.language === "en" ? undefined : row.language}
        className="line-clamp-2 lg:line-clamp-3 xl:line-clamp-2 font-semibold"
      >
        {row.name}
      </p>
      <p className="text-sm text-muted-foreground">
        {[set || "Custom item", gradeLabel(row) || "Raw"].join(". ")}
        <span className="lg:hidden">. {LANGUAGE_LABEL[row.language]}</span>
      </p>
      {!row.active && !row.removedAt && <HatchTag>Hidden from buyers</HatchTag>}
      {row.inEvent && (
        <HatchTag>
          {row.inAuction
            ? `${row.qty} owned · ${row.auctionQty} at auction · ${row.heldQty} on hold · ${row.free} ${price && row.active ? "for sale" : "free"}`
            : "In a claim event"}
        </HatchTag>
      )}
    </div>
  );
}

function PriceTag({
  row,
  price,
  awaiting,
  today,
  onPrice,
}: Parameters<typeof StockRow>[0] & { onPrice: () => void }) {
  const stale = row.asOf ? daysBetween(row.asOf, today) : 0;
  const mkt =
    row.market !== null && row.asOf
      ? `Mkt ${usd(row.market)}, ${shortDate(row.asOf)}`
      : null;
  return (
    <div className="col-start-3 row-start-1 flex flex-col items-end gap-1 lg:col-start-5">
      {price === null && awaiting ? (
        // Not a task yet: price on add usually lands within a minute.
        <span className="inline-flex min-h-9 items-center text-md font-semibold text-muted-foreground">
          No price yet
        </span>
      ) : price === null && !row.inAuction && !row.removedAt ? (
        <button
          type="button"
          onClick={onPrice}
          className="inline-flex min-h-11 items-center px-3 text-md font-semibold text-brand-text shadow-[inset_0_0_0_1.5px_var(--brand)]"
        >
          Set a price
        </button>
      ) : price === null ? (
        <span className="text-sm text-muted-foreground">No price</span>
      ) : (
        <HangTag price={usd(price)} />
      )}
      {row.overridePrice !== null && (
        <span className="text-xs font-semibold text-muted-foreground">
          Fixed price
        </span>
      )}
      {mkt && (
        <span className="num text-right text-xs text-muted-foreground">
          {mkt}
        </span>
      )}
      {stale > STALE_DAYS && (
        <span className="px-1.5 py-1 text-xs leading-none font-semibold text-warning shadow-[inset_0_0_0_1px_currentColor]">
          Price {stale} days old
        </span>
      )}
    </div>
  );
}

/** Back into stock with the quantity it had; it leaves the Removed view. */
function Restore({ row }: { row: Row }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Restore ${row.name}`}
      onClick={() =>
        start(async () => {
          await restore([row.id], row.name);
        })
      }
      className="inline-flex min-h-11 items-center px-3 font-semibold shadow-[inset_0_0_0_1.5px_var(--border-strong)] disabled:opacity-50"
    >
      Restore
    </button>
  );
}

/** One tap per unit onto the table sale, for a buyer standing at the table. */
function Sell({ row }: { row: Row }) {
  const [pending, start] = useTransition();
  const sell = () =>
    start(async () => {
      const ok = await sellAction(row.id).catch(() => null);
      if (ok === null) {
        toast.notSaved(
          "Connection lost. Check the table sale before trying again.",
        );
        return;
      }
      if (!ok) toast.notSaved("None free to sell. A buyer may be holding it.");
    });
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Sell ${row.name}`}
      title="Add one copy to the table sale"
      onClick={sell}
      className="inline-flex min-h-11 items-center px-3 font-semibold shadow-[inset_0_0_0_1.5px_var(--border-strong)] disabled:opacity-50"
    >
      Sell
    </button>
  );
}

function Qty({ row }: { row: Row }) {
  const [shown, setShown] = useOptimistic(row.qty);
  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  // "Not saved." goes once the network is back; the toast says so too.
  useEffect(() => {
    if (!failed) return;
    const clear = () => setFailed(false);
    addEventListener("online", clear);
    return () => removeEventListener("online", clear);
  }, [failed]);
  const hide = () =>
    start(async () => {
      const res = await updateListingAction({ id: row.id, active: false });
      if (res.error) toast.notSaved(res.error);
      else toast.itemHidden(row.name);
    });
  const step = (delta: 1 | -1) =>
    start(async () => {
      setFailed(false);
      const next = Math.max(0, shown + delta);
      setShown(next);
      try {
        // null: the row is gone or not this store's; nothing to warn about.
        const qty = await stepQtyAction(row.id, delta);
        if (qty === 0) toast.qtyZero(row.name, hide);
      } catch {
        // The optimistic value reverts on its own; say why it moved back.
        setFailed(true);
        toast.qtyFailed(shown, () => step(delta));
      }
    });
  return (
    <>
      <Stepper
        value={shown}
        min={row.inAuction ? row.heldQty + row.auctionQty : 0}
        label={`Quantity, ${row.name}`}
        onStep={step}
      />
      {failed ? (
        <span className="text-sm font-semibold text-danger">Not saved.</span>
      ) : (
        shown === 0 && <SoldOut active={row.active} onHide={hide} />
      )}
    </>
  );
}

// The toast's "Hide item" lives here too: toast buttons are shortcuts, never the only path.
function SoldOut({ active, onHide }: { active: boolean; onHide: () => void }) {
  if (!active) return null;
  return (
    <button
      type="button"
      onClick={onHide}
      className="min-h-11 px-1 text-sm font-semibold underline decoration-brand decoration-[1.5px] underline-offset-4"
    >
      Hide
    </button>
  );
}
