"use client";
import { useParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuctionArt } from "./auction-art";

// The preview exists only in this tab, while the server checks the current bid.
type Preview = {
  id: string;
  title: string;
  price: string;
  image: string;
  at: number;
};
let recent: Preview | undefined;
export function rememberAuction(lot: Omit<Preview, "at">) {
  recent = { ...lot, at: Date.now() };
}
export function AuctionPreview() {
  return (
    <Suspense fallback={<PreviewLayout preview={null} />}>
      <SelectedAuction />
    </Suspense>
  );
}
function SelectedAuction() {
  const { id } = useParams<{ id: string }>();
  const [last] = useState(() =>
    recent && Date.now() - recent.at < 30000 ? recent : null,
  );
  return <PreviewLayout preview={last?.id === id ? last : null} />;
}
function PreviewLayout({ preview }: { preview: Preview | null }) {
  return (
    <div role="status" className="grid gap-4 md:grid-cols-2">
      <div className="min-h-32 md:col-start-2">
        {preview ? (
          <>
            <p className="font-display text-3xl font-black md:text-5xl">
              {preview.title}
            </p>
            <p className="mt-3 tabular-nums">Last seen · {preview.price}</p>
          </>
        ) : (
          <div className="skeleton h-20" />
        )}
        <p className="mt-2 text-sm text-muted-foreground">
          Checking latest bids…
        </p>
      </div>
      <div className="grid place-items-center bg-surface rounded-xl h-[calc(30svh+6rem)] md:col-start-1 md:row-start-1 md:row-span-2 md:h-[calc(56svh+7rem)]">
        {preview?.image ? (
          <AuctionArt id={preview.id}>
            {/* Reuse the decoded srcset candidate already in the browser cache. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview.image}
              width={360}
              height={480}
              alt=""
              className="w-full h-[30svh] md:h-[56svh] object-contain"
            />
          </AuctionArt>
        ) : (
          <div className="skeleton size-full" />
        )}
      </div>
      <div className="skeleton h-52" />
    </div>
  );
}
