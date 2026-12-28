"use client";
import { ScanViewer } from "@/components/scan-viewer";
import { AuctionPhoto } from "@/components/auction-photo";
import Image from "next/image";
import { useRef, useState } from "react";
import { ZoomIn, ZoomOut, X } from "lucide-react";
import { AuctionArt } from "@/components/auction-art";

export function ConditionGallery({
  id,
  title,
  details,
  front,
  back,
}: {
  id: string;
  title: string;
  details?: string | null;
  front: string | null;
  back: string | null;
}) {
  const viewer = useRef<HTMLDialogElement>(null);
  const [inspect, setInspect] = useState(false);
  const [rear, setRear] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState<string>();
  if (!front)
    return (
      <p className="text-sm text-muted-foreground">
        No seller photos available
      </p>
    );
  const src = rear && back ? back : front;
  const side = back ? (rear ? "Back" : "Front") : "Listing image";
  const alt = side + " of " + title;
  const imageProps = { src, onError: () => setFailed(src) };
  const recovery = failed === src && (
    <div role="alert" className="text-sm">
      <p>Couldn’t load the photo.</p>
      <button
        type="button"
        className="min-h-11 font-semibold underline"
        onClick={() => {
          setFailed(undefined);
          retry((n) => n + 1);
        }}
      >
        Retry photo
      </button>
    </div>
  );
  const controls = back && (
    <div
      role="group"
      aria-label="Photo side"
      className="flex flex-1 justify-center gap-2 rounded-xl bg-bg p-1"
    >
      {["Front", "Back"].map((name) => (
        <button
          type="button"
          key={name}
          aria-pressed={name === side}
          className="inspect-control inline-flex min-h-12 min-w-20 flex-1 items-center justify-center gap-2 rounded-lg px-2 py-1 text-sm font-semibold whitespace-nowrap aria-pressed:bg-brand/15 aria-pressed:text-brand-text aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-brand"
          onClick={() => {
            setRear(name === "Back");
          }}
        >
          <AuctionPhoto
            alt=""
            src={name === "Front" ? front : back}
            sizes="28px"
            className="h-10 w-7 rounded-sm object-contain"
            onError={() => {}}
          />
          {name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="grid min-w-0 gap-3">
      <button
        type="button"
        aria-label={"Enlarge " + alt}
        className="relative grid w-full cursor-zoom-in place-items-center rounded-lg bg-radial from-[#49312b] to-bg p-2"
        onClick={() => {
          setZoom(false);
          setInspect(true);
          viewer.current?.showModal();
        }}
      >
        <AuctionArt id={id}>
          <AuctionPhoto
            key={side + attempt}
            alt={alt}
            {...imageProps}
            featured={!rear}
            sizes="(max-width: 767px) 65vw, 430px"
            className="h-[clamp(14rem,30svh,21rem)] w-full object-contain md:h-[clamp(22rem,56svh,36rem)]"
          />
        </AuctionArt>
        <ZoomIn
          aria-hidden
          size={38}
          className="absolute right-2 bottom-2 rounded-lg bg-bg/90 p-2 text-text"
        />
      </button>
      {back && (
        <p className="flex flex-wrap items-center justify-between gap-1 px-1 text-xs font-semibold text-muted-foreground">
          <span>Seller photos · Exact card</span>
          <span className="inline-flex items-center gap-1 text-brand-text">
            <ZoomIn aria-hidden size={15} />
            Select to inspect
          </span>
        </p>
      )}
      {recovery}
      {controls || (
        <p className="text-sm text-muted-foreground">
          Older listing. Image may be catalog art.
        </p>
      )}
      <dialog
        ref={viewer}
        onClose={() => setInspect(false)}
        aria-label={"Inspect " + title}
        className="m-auto max-h-[94dvh] w-[94vw] max-w-4xl rounded-xl bg-surface p-3 text-text backdrop:bg-black/80"
      >
        <div className="mb-2 px-1">
          <p className="text-lg font-bold leading-tight">{title}</p>
          <p className="text-xs text-muted-foreground">{details}</p>
        </div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
          {controls}
          <button
            className="inspect-control ml-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-1 px-2"
            type="button"
            onClick={() => setZoom(!zoom)}
            aria-pressed={zoom}
            aria-label="Zoom photo"
          >
            {zoom ? <ZoomOut aria-hidden /> : <ZoomIn aria-hidden />}
          </button>
          <button
            type="button"
            aria-label="Close photo"
            className="inspect-control grid size-11 place-items-center"
            onClick={() => viewer.current?.close()}
          >
            <X aria-hidden />
          </button>
        </div>
        {inspect && (
          <ScanViewer label={alt} zoom={zoom}>
            <Image
              unoptimized
              alt={alt}
              {...imageProps}
              key={side + attempt}
              width={1800}
              height={2520}
            />
          </ScanViewer>
        )}
        {recovery}
      </dialog>
    </div>
  );
}
