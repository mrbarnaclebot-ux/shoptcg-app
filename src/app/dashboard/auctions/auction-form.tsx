"use client";

import { useActionState, useState, useEffect } from "react";
import type { AuctionOption } from "./options";
import Image from "next/image";
import { LocalTime } from "@/components/local-time";
import { currencies } from "@/lib/bid-money";
import { lineButton } from "@/components/ticket-button";
import { create } from "./actions";
import { ConditionPhotos } from "./condition-photos";
import { AuctionItemPicker } from "./item-picker";

const field =
  "block min-w-0 w-full rounded-lg p-3 border border-border-strong mt-2 bg-bg";
export function AuctionForm({
  publicationId,
  items,
  initial,
  storeId,
}: {
  publicationId: string;
  items: AuctionOption[];
  initial?: AuctionOption;
  storeId: string;
}) {
  // Keep this form’s ID across live bid refreshes and network retries.
  const [id] = useState(publicationId);
  const [photos, setPhotos] = useState({ front: "", back: "" });
  const [selected, select] = useState(initial);
  const [now, setNow] = useState<number>();
  const [draftNote, setNote] = useState("");
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const kickoff = setTimeout(tick, 0);
    const clock = setInterval(tick, 15000);
    return () => {
      clearTimeout(kickoff);
      clearInterval(clock);
    };
  }, []);
  const key = "auction-draft-" + storeId + "-" + selected?.id;
  const [state, action, pending] = useActionState(create, {});
  const [draft, update] = useState({
    currency: "",
    opening: "",
    increment: "",
    delay: "0",
    minutes: "60",
    checked: false,
  });
  const end =
    now &&
    draft.minutes &&
    draft.delay &&
    +draft.minutes > 0 &&
    +draft.minutes <= 10080 &&
    +draft.delay >= 0 &&
    +draft.delay <= 10080
      ? new Date(now + (+draft.minutes + +draft.delay) * 60000)
      : null;
  const change = (
    key: "currency" | "opening" | "increment" | "delay" | "minutes",
    value: string,
  ) => update((old) => ({ ...old, [key]: value, checked: false }));
  return (
    <form
      action={action}
      onReset={(event) => event.preventDefault()}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 bg-surface p-4 rounded-xl"
    >
      <input type="hidden" name="publicationId" value={id} />
      <fieldset
        disabled={pending}
        className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4"
      >
        <AuctionItemPicker
          items={items}
          selected={selected}
          onSelect={(item) => {
            select(item);
            setPhotos({ front: "", back: "" });
            setNote("");
            update((old) => ({ ...old, checked: false }));
          }}
        />
        {selected && (
          <div className="flex flex-wrap gap-x-4">
            <button
              type="button"
              className="min-h-11 text-sm font-semibold underline"
              onClick={() => {
                try {
                  sessionStorage.setItem(
                    key,
                    JSON.stringify({ ...draft, checked: false }),
                  );
                  setNote(
                    "Amounts and timing saved in this tab. Reselect photos when you return.",
                  );
                } catch {
                  setNote(
                    "This browser couldn’t save a draft. Keep this page open.",
                  );
                }
              }}
            >
              Save draft
            </button>
            <button
              type="button"
              className="min-h-11 text-sm font-semibold underline"
              onClick={() => {
                try {
                  const data = JSON.parse(
                    sessionStorage.getItem(key) ?? "null",
                  );
                  if (
                    !data ||
                    !Object.keys(draft).every(
                      (k) => k === "checked" || typeof data[k] === "string",
                    )
                  )
                    throw Error();
                  update({ ...data, checked: false });
                  setNote("Draft restored. Check the details and end time.");
                } catch {
                  setNote("No saved draft for this item in this tab.");
                }
              }}
            >
              Restore draft
            </button>
            <p className="w-full text-sm text-muted-foreground" role="status">
              {draftNote}
            </p>
          </div>
        )}
        {selected && (
          <div onChange={() => update((old) => ({ ...old, checked: false }))}>
            <ConditionPhotos
              key={selected.id}
              preview={(side, src) =>
                setPhotos((old) => ({ ...old, [side]: src }))
              }
            />
          </div>
        )}
        <label>
          Currency
          <select
            required
            name="currency"
            value={draft.currency}
            onChange={(e) => change("currency", e.target.value)}
            className={field}
          >
            <option value="" disabled>
              Choose local currency
            </option>
            {Object.keys(currencies).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Starting bid
            <input
              className={field}
              name="opening"
              inputMode="decimal"
              required
              value={draft.opening}
              onChange={(e) => change("opening", e.target.value)}
            />
          </label>
          <label>
            Minimum increase
            <input
              className={field}
              name="increment"
              inputMode="decimal"
              required
              value={draft.increment}
              onChange={(e) => change("increment", e.target.value)}
            />
          </label>
          <label>
            Start in minutes
            <input
              type="number"
              min="0"
              max="10080"
              className={field}
              name="delay"
              required
              value={draft.delay}
              onChange={(e) => change("delay", e.target.value)}
            />
          </label>
          <label>
            Duration in minutes
            <input
              type="number"
              min="1"
              max="10080"
              className={field}
              name="minutes"
              required
              value={draft.minutes}
              onChange={(e) => change("minutes", e.target.value)}
            />
          </label>
        </div>
        <div
          role="group"
          aria-label="Quick durations"
          className="flex flex-wrap gap-2"
        >
          {(
            [
              ["1 hour", "60"],
              ["6 hours", "360"],
              ["1 day", "1440"],
              ["3 days", "4320"],
            ] as const
          ).map(([label, value]) => (
            <button
              key={value}
              type="button"
              aria-pressed={draft.minutes === value}
              onClick={() => change("minutes", value)}
              className="min-h-11 rounded-lg border border-border-strong px-3 text-sm font-semibold aria-pressed:border-brand aria-pressed:bg-brand/10 aria-pressed:text-brand-text"
            >
              {label}
            </button>
          ))}
        </div>
        <p className="min-h-6 text-sm font-semibold">
          {end && (
            <>
              Estimated close · <LocalTime value={end} />
            </>
          )}
        </p>
        <p className="max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
          Publishing locks the currency and reserves the item. You can cancel
          until the first bid. Late bids restore 30 seconds, up to five extra
          minutes. Arrange handoff within 24 hours of a win.
        </p>
        {selected && (
          <div className="grid gap-1 rounded-xl border border-border-strong p-3 text-sm tabular-nums">
            <strong>{selected.label}</strong>
            <div className="flex gap-3">
              {(["front", "back"] as const).map(
                (side) =>
                  photos[side] && (
                    <a
                      key={side}
                      href={"#auction-" + side}
                      aria-label={"Change " + side + " photo"}
                      className="grid gap-1 text-center text-sm capitalize underline"
                    >
                      <Image
                        src={photos[side]}
                        alt={side + " of " + selected.label}
                        unoptimized
                        width={64}
                        height={90}
                        className="h-20 w-16 object-contain"
                      />
                      {side}
                    </a>
                  ),
              )}
            </div>
            <p>
              Opening bid {draft.currency} {draft.opening || "—"} · Increase{" "}
              {draft.increment || "—"}
            </p>
            {end && (
              <p>
                Closes around <LocalTime value={end} />
              </p>
            )}
            <p>One copy will be reserved. {selected.qty - 1} remaining.</p>
          </div>
        )}
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            name="confirmed"
            value="yes"
            required
            checked={draft.checked}
            onChange={(e) =>
              update((old) => ({ ...old, checked: e.target.checked }))
            }
          />
          These are my photos of the exact item. I checked the currency and
          amounts.
        </label>
      </fieldset>
      {state.error && (
        <p role="alert" className="text-danger">
          {state.error}
        </p>
      )}
      <button
        className={lineButton}
        disabled={pending || !selected}
        aria-busy={pending}
      >
        {pending ? "Publishing…" : "Publish auction"}
      </button>
    </form>
  );
}
