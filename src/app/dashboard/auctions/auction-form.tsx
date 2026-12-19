"use client";

import { useActionState, useState } from "react";
import { currencies } from "@/lib/bid-money";
import { lineButton } from "@/components/ticket-button";
import { create } from "./actions";
import { AuctionItemPicker } from "./item-picker";

const field = "block w-full rounded-lg p-3 border mt-2 bg-surface";
export function AuctionForm({
  items,
}: {
  items: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(create, {});
  const [draft, update] = useState({
    currency: "",
    opening: "",
    increment: "",
    delay: "0",
    minutes: "60",
    checked: false,
  });
  const change = (
    key: "currency" | "opening" | "increment" | "delay" | "minutes",
    value: string,
  ) => update((old) => ({ ...old, [key]: value }));
  return (
    <form
      action={action}
      onReset={(event) => event.preventDefault()}
      className="grid gap-4 bg-surface p-5 rounded-xl"
    >
      <AuctionItemPicker items={items} />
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
      <p className="max-w-[65ch]">
        Publishing locks the currency and reserves the item. You can cancel
        until the first bid. Late bids restore 30 seconds, up to five extra
        minutes. Arrange handoff within 24 hours of a win.
      </p>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          required
          checked={draft.checked}
          onChange={(e) =>
            update((old) => ({ ...old, checked: e.target.checked }))
          }
        />
        I checked the item, currency and amounts.
      </label>
      {state.error && (
        <p role="alert" className="text-danger">
          {state.error}
        </p>
      )}
      <button className={lineButton} disabled={pending} aria-busy={pending}>
        {pending ? "Publishing…" : "Publish auction"}
      </button>
    </form>
  );
}
