"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

/**
 * Filters, sort, search and pages as one surface. A link or search here that
 * only changes the query (never an item link) runs as one transition: the
 * tapped chip lights at once ([data-going], styled in showfloor.css), the
 * grid dims while the server answers. Without JS it all still navigates.
 */
export function Browse({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  // Landed: the new page has its own aria-current, so the optimistic mark goes.
  useEffect(() => {
    if (!pending)
      for (const el of document.querySelectorAll("[data-going]"))
        el.removeAttribute("data-going");
  }, [pending]);

  // Two frames first: a prefetched filter starts rendering at once and held
  // the main thread for about a second, so the lit chip never got painted.
  const go = (url: URL, replace = false) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        start(() =>
          router[replace ? "replace" : "push"](url.pathname + url.search, {
            scroll: false,
          }),
        ),
      ),
    );

  return (
    <div
      data-browsing={pending || undefined}
      onClickCapture={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
          return;
        const a = (e.target as Element).closest("a");
        // Paging stays a plain link: from the foot of a 1,000-tile page this
        // path was measurably slower to land, and the page top is fine there.
        if (!a || a.target || a.closest("[data-plain]")) return;
        if (!sameView(new URL(a.href))) return;
        e.preventDefault();
        for (const el of document.querySelectorAll("[data-going]"))
          el.removeAttribute("data-going");
        a.setAttribute("data-going", "");
        a.closest("details")?.removeAttribute("open");
        go(new URL(a.href));
      }}
      onSubmitCapture={(e) => {
        const form = e.target as HTMLFormElement;
        const url = new URL(form.action);
        if (form.method !== "get" || !sameView(url)) return;
        e.preventDefault();
        // Typing (search-input.tsx) replaces the entry; Enter adds one.
        const typed = "typed" in form.dataset;
        delete form.dataset.typed;
        for (const [k, v] of new FormData(form))
          if (typeof v === "string" && v.trim()) url.searchParams.append(k, v);
        go(url, typed);
      }}
    >
      {children}
    </div>
  );
}

/** This store page with other filters: an item link or another site is left alone. */
const sameView = (url: URL) =>
  url.origin === location.origin && url.pathname === location.pathname;
