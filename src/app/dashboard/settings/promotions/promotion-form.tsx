"use client";
import { useState, useTransition } from "react";
import { LocalTime } from "@/components/local-time";
import { RefreshAt } from "@/components/refresh-at";
import { salePrice } from "@/lib/vendor-price";
import { usd } from "@/lib/format";
import { updatePromotion } from "./actions";

const button =
  "rounded-lg border px-4 min-h-11 text-sm font-bold hover:underline disabled:opacity-60";
const primary = button + " bg-brand text-on-brand border-brand";
type Current = { pct: number; until: string; paused: boolean };
export function PromotionForm({
  current,
  count,
  excluded,
  examples,
  refreshIn,
}: {
  refreshIn: number | null;
  current: Current | null;
  count: number;
  excluded: number;
  examples: { name: string; price: number; fixed: boolean }[];
}) {
  const [pct, setPct] = useState(current?.pct ?? 15);
  const [end, setEnd] = useState("");
  const [review, setReview] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const until =
    current?.until ??
    (end && Number.isFinite(Date.parse(end))
      ? new Date(end).toISOString()
      : "");
  const valid = Number.isInteger(pct) && pct >= 1 && pct <= 90;
  function change(action: "start" | "pause" | "resume" | "end") {
    setError("");
    start(async () => {
      const result = await updatePromotion({ action, pct, until }).catch(
        () => "Could not save. Refresh to check your sale.",
      );
      if (result) setError(result);
    });
  }
  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      <div className="grid content-start gap-4">
        <p className="text-muted-foreground">
          Discount available retail stock, including fixed prices and new
          listings. Your regular prices return when the sale ends.
        </p>
        {current ? (
          <>
            <h2 className="text-xl font-bold" role="status">
              {current.paused ? "Paused" : "Active"} · {pct}% off
            </h2>
            <p>
              Ends <LocalTime value={until} />
            </p>
            <RefreshAt inMs={refreshIn} />
            <button
              className={primary}
              disabled={pending}
              onClick={() => change(current.paused ? "resume" : "pause")}
            >
              {current.paused ? "Resume sale" : "Pause sale"}
            </button>
            {ending ? (
              <div>
                <p>Restore normal prices now?</p>
                <button
                  disabled={pending}
                  className={button}
                  onClick={() => change("end")}
                >
                  Confirm end sale
                </button>{" "}
                <button className={button} onClick={() => setEnding(false)}>
                  Keep sale
                </button>
              </div>
            ) : (
              <button
                disabled={pending}
                className={button}
                onClick={() => setEnding(true)}
              >
                End sale
              </button>
            )}
          </>
        ) : (
          <>
            <fieldset
              disabled={review || pending}
              className="grid min-w-0 gap-3"
            >
              <legend className="mb-2 text-lg font-bold">Discount</legend>
              <div className="flex flex-wrap gap-2">
                {[5, 10, 15, 20].map((v) => (
                  <button
                    key={v}
                    className={pct === v ? primary : button}
                    aria-pressed={v === pct}
                    onClick={() => setPct(v)}
                  >
                    {v}%
                  </button>
                ))}
              </div>
              <label className="grid gap-2 font-semibold">
                Custom percentage (1–90)
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={pct || ""}
                  onChange={(e) => setPct(Number(e.target.value))}
                  className="min-h-12 w-28 rounded-lg border bg-surface px-3"
                />
              </label>
              <label className="grid min-w-0 gap-2 font-semibold">
                End of sale · your local time
                <input
                  type="datetime-local"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className="min-h-12 w-full min-w-0 rounded-lg border bg-surface px-3"
                />
              </label>
            </fieldset>
          </>
        )}
        <p className="font-bold">
          {count} eligible listings · {excluded} excluded from active inventory
        </p>
        <p className="text-sm text-muted-foreground">
          Hidden, unavailable and unpriced stock, auctions and claim events are
          excluded. Existing orders keep their quoted prices. No additional
          order discount applies.
        </p>
      </div>
      <div className="paper grid min-w-0 content-start gap-4 self-start rounded-xl p-5 text-foreground">
        <h2 className="text-xl font-bold">
          {review ? "Confirm storewide sale" : "Price preview"} · USD
        </h2>
        {valid ? (
          <>
            {examples.map((x, i) => (
              <div
                key={i}
                className="flex flex-wrap justify-between gap-2 border-b border-dashed pb-3"
              >
                <div className="min-w-0 break-words">
                  {x.name}
                  <small className="block">
                    {x.fixed ? "Fixed" : "Market rule"}
                  </small>
                </div>
                <div className="tabular-nums">
                  <s>{usd(x.price)}</s> <b>{usd(salePrice(x.price, pct)!)}</b>
                </div>
              </div>
            ))}
            {examples.length > 0 && (
              <p>
                Sample total for one of each{" "}
                <strong>
                  {usd(
                    examples.reduce(
                      (sum, x) => sum + salePrice(x.price, pct)!,
                      0,
                    ),
                  )}
                </strong>
              </p>
            )}
            {until && (
              <p>
                {pct}% off until <LocalTime value={until} />
              </p>
            )}
          </>
        ) : (
          <p>Choose a whole percentage from 1 to 90.</p>
        )}
        {!current &&
          (review ? (
            <>
              <button
                className={primary}
                disabled={pending}
                onClick={() => change("start")}
              >
                Start {pct}% sale now
              </button>
              <button
                className={button}
                disabled={pending}
                onClick={() => {
                  setReview(false);
                  setError("");
                }}
              >
                Edit details
              </button>
            </>
          ) : (
            <button
              className={primary}
              disabled={!valid || !count}
              onClick={() => {
                if (!until || Date.parse(until) <= Date.now())
                  return setError("Choose a future end time.");
                setError("");
                setReview(true);
              }}
            >
              Review sale
            </button>
          ))}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
