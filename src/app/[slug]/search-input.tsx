"use client";

import { useRef } from "react";

/** How long typing pauses before the grid follows. */
const WAIT_MS = 250;

/**
 * The store search box. Results follow as you type: a pause sends the form,
 * which Browse turns into a transition (replacing, not adding, history).
 * Without JS it is a plain field and Enter searches.
 */
export function SearchInput({ defaultValue }: { defaultValue?: string }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <input
      type="search"
      name="q"
      defaultValue={defaultValue}
      maxLength={60}
      enterKeyHint="search"
      autoComplete="off"
      placeholder="Search name or number"
      aria-label="Search name or number"
      onChange={(e) => {
        const form = e.currentTarget.form;
        clearTimeout(timer.current);
        if (!form) return;
        timer.current = setTimeout(() => {
          form.dataset.typed = "";
          form.requestSubmit();
        }, WAIT_MS);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") clearTimeout(timer.current);
      }}
      className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
    />
  );
}
