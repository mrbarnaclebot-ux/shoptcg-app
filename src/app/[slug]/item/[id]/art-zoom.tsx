"use client";

import { ScanViewer } from "@/components/scan-viewer";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import { previousScan } from "../loading-art";
import {
  useState,
  useId,
  useRef,
  useLayoutEffect,
  type ReactNode,
} from "react";

/**
 * Tap the art to see the whole scan, edge to edge. A native dialog: focus,
 * Escape and the backdrop come with it.
 */
export function ArtZoom(props: {
  src: string;
  name: string;
  itemId: string;
  language?: string;
  catalog: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const [zoom, setZoom] = useState(false);
  const label = [props.name, props.language].filter(Boolean).join(" ");
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const img =
      trigger.current?.querySelector<HTMLImageElement>("[data-art] img");
    const thumb = previousScan(props.itemId);
    if (!img || !thumb || img.complete) return;
    // A cached grid image stays in place until the matching scan has decoded.
    img.style.backgroundImage = "url(" + JSON.stringify(thumb) + ")";
    img.style.backgroundSize = "contain";
    img.style.backgroundRepeat = "no-repeat";
    img.style.backgroundPosition = "center";
    const clear = () => {
      img.style.backgroundImage = "";
    };
    img.decode().then(clear, clear);
    return clear;
  }, [props.itemId]);
  return (
    <>
      <button
        type="button"
        ref={trigger}
        {...{ commandfor: id, command: "show-modal" }}
        onClick={(e) => {
          if (!("commandForElement" in e.currentTarget))
            dialog.current?.showModal();
        }}
        aria-label={`View ${label} full size`}
        aria-describedby={id + "-source"}
        className={`relative block cursor-zoom-in ${props.className ?? ""}`}
      >
        {props.children}
        <ZoomIn
          aria-hidden
          className="absolute bottom-2 right-2 rounded-full bg-bg/90 p-2 size-10 text-white shadow-md"
        />
      </button>
      <p
        id={id + "-source"}
        className="mt-2 text-center text-xs font-medium text-muted-foreground"
      >
        {props.catalog ? "Catalog artwork" : "Seller image"} · Select to enlarge
      </p>
      <dialog
        id={id}
        ref={dialog}
        aria-label={props.name}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        onClose={() => setZoom(false)}
        className="m-auto w-[94vw] max-w-3xl max-h-[94dvh] rounded-xl bg-surface p-3 text-text backdrop:bg-black/85"
      >
        <div className="mb-2 flex items-center gap-2">
          <div className="min-w-0 flex-1 px-1">
            <p className="truncate text-lg font-bold">{label}</p>
            <span className="text-xs text-muted-foreground">
              {props.catalog ? "Catalog artwork" : "Seller image"}
            </span>
          </div>
          <button
            type="button"
            className="inspect-control grid size-11 place-items-center"
            aria-pressed={zoom}
            aria-label="Zoom photo"
            onClick={() => setZoom(!zoom)}
          >
            {zoom ? <ZoomOut aria-hidden /> : <ZoomIn aria-hidden />}
          </button>
          <button
            type="button"
            autoFocus
            {...{ commandfor: id, command: "close" }}
            onClick={() => dialog.current?.close()}
            aria-label="Close"
            className="inspect-control grid size-11 place-items-center"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <ScanViewer label={label} zoom={zoom}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={props.src}
            width={630}
            height={880}
            loading="lazy"
            alt={label}
          />
        </ScanViewer>
      </dialog>
    </>
  );
}
