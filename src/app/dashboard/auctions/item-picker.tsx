"use client";

import { useMemo, useState } from "react";

export function AuctionItemPicker({
  items,
}: {
  items: { id: string; label: string }[];
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const matches = useMemo(() => {
    const words = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    return items.filter((item) =>
      words.every((word) => item.label.toLocaleLowerCase().includes(word)),
    );
  }, [items, query]);
  const shown = matches.slice(0, 100);
  return (
    <div className="grid min-w-0 gap-2">
      <label className="grid gap-2">
        Find an item
        <input
          type="search"
          value={query}
          placeholder="Name, set or number"
          className="min-w-0 rounded-lg border border-border-strong bg-bg p-3"
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
        />
      </label>
      <label className="grid gap-2">
        Item
        <select
          name="listingId"
          required
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
          className="min-w-0 rounded-lg border border-border-strong bg-surface p-3"
        >
          <option value="" disabled>
            Select a single-copy item
          </option>
          {shown.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <p className="text-sm text-muted-foreground" role="status">
        {matches.length > 100
          ? `Showing 100 of ${matches.length} items. Search to narrow the list.`
          : `${matches.length} matching items.`}
      </p>
    </div>
  );
}
