"use client";

import { useParams } from "next/navigation";
import { ViewTransition, type ReactNode, useState } from "react";
import Link from "next/link";

// Keep just the last decoded thumbnail for the next loading boundary.
// Never persist store images or reuse a preview for a different item.
let preview: { id: string; src: string } | undefined;
export function TileLink({
  id,
  href,
  className,
  children,
}: {
  id: string;
  href: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={(event) => {
        const image =
          event.currentTarget.querySelector<HTMLImageElement>("[data-art] img");
        preview = image?.naturalWidth
          ? { id, src: image.currentSrc }
          : undefined;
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
    thumb && thumb.id === id ? (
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
