"use client";

import { useRef, useLayoutEffect, useState, type ReactNode } from "react";
import {
  Scan,
  MoveUpLeft,
  MoveUpRight,
  MoveDownLeft,
  MoveDownRight,
} from "lucide-react";

const details = [
  ["Top left", 0, 0, MoveUpLeft],
  ["Top right", 1, 0, MoveUpRight],
  ["Center", 0.5, 0.5, Scan],
  ["Bottom left", 0, 1, MoveDownLeft],
  ["Bottom right", 1, 1, MoveDownRight],
] as const;

/** Native scrolling keeps the unaltered image pannable with a finger or keyboard.
 * The five stops let a buyer compare the same spots on each side. */
export function ScanViewer({
  label,
  zoom,
  children,
}: {
  label: string;
  zoom: boolean;
  children: ReactNode;
}) {
  const pane = useRef<HTMLDivElement>(null);
  const [spot, select] = useState(2);
  function pan(index: number) {
    const el = pane.current;
    if (!el) return;
    const [, x, y] = details[index];
    el.scrollTo(
      (el.scrollWidth - el.clientWidth) * x,
      (el.scrollHeight - el.clientHeight) * y,
    );
  }
  useLayoutEffect(() => {
    if (!zoom) return;
    const el = pane.current!;
    pan(spot);
    const resize = new ResizeObserver(() => pan(spot));
    if (el.firstElementChild) resize.observe(el.firstElementChild);
    return () => resize.disconnect();
  }, [zoom, spot, label]);
  return (
    <>
      <div
        ref={pane}
        className="scan-pane"
        data-zoom={zoom}
        role="region"
        aria-label={label}
        tabIndex={zoom ? 0 : undefined}
      >
        {children}
      </div>
      {zoom && (
        <div
          role="group"
          aria-label="Inspect a detail"
          className="mt-2 flex items-center justify-center gap-1"
        >
          {details.map(([name, , , Icon], index) => (
            <button
              key={name}
              aria-label={name}
              title={name}
              type="button"
              onClick={() => {
                select(index);
                pan(index);
              }}
              className="inspect-control grid size-11 shrink-0 place-items-center border border-border bg-bg"
            >
              <Icon size={18} aria-hidden />
            </button>
          ))}
        </div>
      )}
      <p
        className="mt-2 text-center text-xs text-muted-foreground"
        role="status"
      >
        {zoom
          ? "Choose a corner or scroll the image to pan"
          : "Zoom in to see more detail"}
      </p>
    </>
  );
}
