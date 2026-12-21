"use client";
import Image from "next/image";
import { useState } from "react";

// Only resize public, immutable seller uploads. Keep the original for zoom
// and fall back to it when the optimizer cannot retrieve the photo.
export function AuctionPhoto({
  src,
  alt,
  sizes,
  featured = false,
  className,
  onError,
}: {
  src: string;
  alt: string;
  sizes: string;
  featured?: boolean;
  className?: string;
  onError: () => void;
}) {
  const [direct, setDirect] = useState(false);
  const host = process.env.NEXT_PUBLIC_PHOTO_HOST;
  const optimize =
    !direct &&
    host &&
    src.startsWith("https://" + host + "/ipfs/") &&
    !/[?#]/.test(src);
  return (
    <Image
      width={360}
      height={480}
      alt={alt}
      src={src}
      sizes={sizes}
      unoptimized={!optimize}
      preload={featured}
      className={className}
      onError={() => (optimize ? setDirect(true) : onError())}
    />
  );
}
