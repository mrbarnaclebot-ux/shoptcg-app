"use client";
import { useState, useEffect } from "react";
import { searchItems } from "./actions";
import type { AuctionOption } from "./options";

export function AuctionItemPicker({
  items,
  selected,
  onSelect,
}: {
  items: AuctionOption[];
  selected?: AuctionOption;
  onSelect: (item?: AuctionOption) => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{
    q: string;
    rows: AuctionOption[];
    failed?: boolean;
  }>({ q: "", rows: items });
  const q = query.trim();
  useEffect(() => {
    if (!q) return;
    let current = true;
    const timer = setTimeout(() => {
      searchItems(q).then(
        (rows) => {
          if (current) setResult({ q, rows });
        },
        () => {
          if (current) setResult({ q, rows: [], failed: true });
        },
      );
    }, 240);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [q]);
  const pending = !!q && result.q !== q;
  const rows = !q ? items : pending ? [] : result.rows;
  const shown = rows.slice(0, 100);
  if (selected && !shown.some((i) => i.id === selected.id))
    shown.unshift(selected);
  return (
    <div className="grid min-w-0 gap-3">
      <label className="grid min-w-0 gap-1.5">
        Find an item
        <input
          type="search"
          value={query}
          maxLength={100}
          placeholder="Name, set or number"
          aria-describedby="item-count"
          className="min-w-0 w-full rounded-lg border border-border-strong bg-bg p-3"
          onChange={(e) => {
            setQuery(e.target.value);
            onSelect(undefined);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
        />
      </label>
      <label className="grid min-w-0 gap-1.5">
        Item
        <select
          name="listingId"
          required
          value={selected?.id ?? ""}
          onChange={(e) => onSelect(shown.find((i) => i.id === e.target.value))}
          className="w-full min-w-0 rounded-lg border border-border-strong bg-bg p-3"
        >
          <option value="" disabled>
            Choose an available item
          </option>
          {shown.map((i) => (
            <option key={i.id} value={i.id}>
              {i.label}
            </option>
          ))}
        </select>
      </label>
      <p
        id="item-count"
        role="status"
        className="text-sm text-muted-foreground"
      >
        {pending
          ? "Searching inventory…"
          : q && result.failed
            ? "Search failed. Change the search or clear it to try again."
            : rows.length > 100
              ? "Showing the first 100 matching items. Narrow your search."
              : rows.length
                ? rows.length + " matching items."
                : "No matches. Try another name, set or number."}
      </p>
      {selected && (
        <div className="grid gap-1 rounded-lg border border-brand/30 bg-brand/5 p-3">
          <strong>{selected.label}</strong>
          <p className="text-sm">
            {selected.qty > 1
              ? `You’re auctioning one of ${selected.qty} copies. All copies on this listing will be unavailable for other sales until the auction and any handoff finish.`
              : "One copy will be reserved until the auction and any handoff finish."}
          </p>
        </div>
      )}
    </div>
  );
}
