"use client";

import { useParams } from "next/navigation";
import { ViewTransition, type ReactNode, useState } from "react";
import Link from "next/link";
import { HangTag } from "@/components/hang-tag";

// Keep just the last decoded thumbnail for the next loading boundary.
// Never persist store images or reuse a preview for a different item.
type Snapshot = {
  name: string;
  language?: string;
  meta: string;
  tag: { main: string; sub: string | null } | null;
};
let preview: (Snapshot & { id: string; src?: string }) | undefined;
export function previousScan(id: string) {
  return preview?.id === id ? preview.src : undefined;
}
let returnTo:
  { id: string; path: string; query: string; top: number } | undefined;

export function rememberGridPosition(id: string) {
  returnTo = {
    id,
    path: location.pathname,
    query: location.search,
    top: window.scrollY,
  };
}

// Only a click on this seller's own grid can provide a filtered destination.
// Neither the original document referrer nor history length identifies it.
export function listingOrigin(slug: string, id: string) {
  const from = returnTo;
  return from?.id === id && from.path === "/" + slug
    ? from.path + from.query
    : null;
}

// The store grid may stream in after navigation. Restore the card's previous
// viewport position without taking focus away from another control.
export function restoreCardFocus() {
  const target = returnTo;
  returnTo = undefined;
  if (
    !target ||
    location.pathname !== target.path ||
    location.search !== target.query
  )
    return;
  const find = () => {
    if (document.activeElement !== document.body) return true;
    const card = document.getElementById("listing-" + target.id);
    if (!card?.getClientRects().length) return false;
    // The arrival animation moves the tile by 8px. Restore the actual
    // document scroll position, independent of the current animation frame.
    window.scrollTo({ top: target.top, behavior: "instant" });
    const rect = card.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight)
      card.scrollIntoView({ block: "center", behavior: "instant" });
    card.focus({ preventScroll: true });
    return true;
  };
  if (find()) return;
  const observer = new MutationObserver(() => {
    if (find()) observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  const timer = window.setTimeout(() => {
    observer.disconnect();
    if (!find())
      document
        .querySelector<HTMLElement>("main")
        ?.focus({ preventScroll: true });
  }, 2000);
  return () => {
    observer.disconnect();
    clearTimeout(timer);
  };
}

export function TileLink({
  id,
  details,
  href,
  className,
  children,
}: {
  id: string;
  details: Snapshot;
  href: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <Link
      id={"listing-" + id}
      href={href}
      className={className}
      onClick={(event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.shiftKey ||
          event.button !== 0
        )
          return;
        rememberGridPosition(id);
        const image =
          event.currentTarget.querySelector<HTMLImageElement>("[data-art] img");
        preview = {
          ...details,
          id,
          src: image?.naturalWidth ? image.currentSrc : undefined,
        };
      }}
    >
      {children}
    </Link>
  );
}

/**
 * The loading art box, under the same name as the tile it was tapped from,
 * so the tile's art grows into this box at once instead of waiting for the
 * page. The real art then takes the same name and the same place.
 */
export function LoadingArt() {
  const { id } = useParams<{ id?: string }>();
  const [thumb] = useState(() => preview);
  const box =
    thumb?.src && thumb.id === id ? (
      // The browser already has this precise srcset candidate.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt=""
        src={thumb.src}
        width={315}
        height={440}
        className="block w-full aspect-[63/88] object-contain bg-surface"
      />
    ) : (
      <span className="skeleton block aspect-[63/88]" />
    );
  if (!id) return box;
  return (
    <ViewTransition name={`art-${id}`} share="morph" default="none">
      {box}
    </ViewTransition>
  );
}

export function LoadingDetails() {
  const { id } = useParams<{ id?: string }>();
  const [selected] = useState(() => preview);
  if (!selected || selected.id !== id)
    return <p className="text-muted-foreground">Loading card details…</p>;
  return (
    <>
      <div data-card-preview>
        <p
          lang={selected.language}
          className="font-display text-3xl font-black text-balance md:text-[3.25rem]"
        >
          {selected.name}
        </p>
        <p className="num mt-2 text-muted-foreground">{selected.meta}</p>
      </div>
      {selected.tag && (
        <HangTag
          className="self-start"
          price={selected.tag.main}
          sub={selected.tag.sub}
        />
      )}
      <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <span className="size-2 rounded-full bg-brand motion-safe:animate-pulse" />
        Checking price and availability…
      </p>
    </>
  );
}
