"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { ZoomIn, ZoomOut, X } from "lucide-react";
import { AuctionArt } from "@/components/auction-art";

export function ConditionGallery({
  id,
  title,
  front,
  back,
}: {
  id: string;
  title: string;
  front: string | null;
  back: string | null;
}) {
  const viewer = useRef<HTMLDialogElement>(null);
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
      className="flex justify-center gap-1"
    >
      {["Front", "Back"].map((name) => (
        <button
          type="button"
          key={name}
          aria-pressed={name === side}
          className="min-h-11 min-w-11 rounded-lg px-1 text-sm font-semibold whitespace-nowrap aria-pressed:bg-brand/15 aria-pressed:text-brand-text"
          onClick={() => {
            setRear(name === "Back");
            setZoom(false);
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="grid min-w-0 gap-1">
      <button
        type="button"
        aria-label={"Enlarge " + alt}
        className="relative grid w-full cursor-zoom-in place-items-center rounded-lg"
        onClick={() => {
          setZoom(false);
          viewer.current?.showModal();
        }}
      >
        <AuctionArt id={id}>
          <Image
            key={side + attempt}
            alt={alt}
            {...imageProps}
            width={400}
            height={560}
            unoptimized
            className="h-32 w-full object-contain md:h-auto md:max-h-[55vh]"
          />
        </AuctionArt>
        <ZoomIn
          aria-hidden
          size={27}
          className="absolute right-0 bottom-0 rounded-md bg-bg p-1 text-text"
        />
      </button>
      {recovery}
      {controls || (
        <p className="text-sm text-muted-foreground">
          Older listing. Image may be catalog art.
        </p>
      )}
      <dialog
        ref={viewer}
        aria-label={"Inspect " + title}
        className="m-auto max-h-[94dvh] w-[94vw] max-w-4xl rounded-xl bg-surface p-3 text-text backdrop:bg-black/80"
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
          {controls}
          <button
            className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-1 px-2"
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
            className="grid size-11 place-items-center"
            onClick={() => viewer.current?.close()}
          >
            <X aria-hidden />
          </button>
        </div>
        <div
          className="max-h-[72dvh] overflow-auto"
          tabIndex={0}
          role="region"
          aria-label={alt}
          key={side + zoom + attempt}
        >
          <Image
            unoptimized
            alt={alt}
            {...imageProps}
            width={1800}
            height={2520}
            className={
              zoom
                ? "h-auto w-[max(160%,60rem)] max-w-none"
                : "mx-auto max-h-[72dvh] w-auto object-contain"
            }
          />
        </div>
        {recovery}
      </dialog>
    </div>
  );
}
