"use client";
import Image from "next/image";
import { useState, useEffect } from "react";
import { Camera } from "lucide-react";

type Preview = (side: "front" | "back", src: string) => void;
function Photo({
  side,
  preview,
}: {
  side: "front" | "back";
  preview: Preview;
}) {
  const [src, setSrc] = useState("");
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );
  const id = "auction-" + side;
  const label = side === "front" ? "Front photo" : "Back photo";
  return (
    <div className="grid min-w-0 content-start gap-2">
      <label
        htmlFor={id}
        className="inline-flex min-h-11 items-center gap-2 font-semibold"
      >
        <Camera size={18} aria-hidden />
        {label}
      </label>
      {src && (
        <Image
          unoptimized
          src={src}
          width={240}
          height={300}
          alt={label + " preview"}
          className="h-44 w-full rounded-lg bg-bg object-contain"
        />
      )}
      <input
        id={id}
        type="file"
        name={side}
        required
        accept="image/jpeg,image/png,image/webp"
        aria-describedby={error ? id + "-error" : "auction-photo-help"}
        aria-invalid={!!error}
        className="min-h-12 min-w-0 w-full rounded-lg border border-border-strong bg-bg p-2 text-sm file:mr-2 file:rounded file:bg-brand/15 file:px-2 file:py-2 file:font-semibold file:text-brand-text"
        onChange={(event) => {
          const input = event.currentTarget,
            file = input.files?.[0];
          const problem =
            file && file.size > 2 * 1024 * 1024
              ? "Choose a smaller file, up to 2 MB."
              : file &&
                  !["image/jpeg", "image/png", "image/webp"].includes(file.type)
                ? "Choose a JPEG, PNG or WebP."
                : "";
          input.setCustomValidity(problem);
          setError(problem);
          const next = file && !problem ? URL.createObjectURL(file) : "";
          setSrc(next);
          preview(side, next);
        }}
      />
      {error && (
        <p role="alert" id={id + "-error"} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function ConditionPhotos({ preview }: { preview: Preview }) {
  return (
    <fieldset className="min-w-0 rounded-xl border border-border-strong p-3">
      <legend className="px-1 font-bold">Photos of the actual item</legend>
      <p
        className="max-w-[65ch] text-sm leading-relaxed text-muted-foreground"
        id="auction-photo-help"
      >
        Show the front and back of the exact copy you’ll hand over. Include
        every corner and any damage. These photos are public. No stock images.
        JPEG, PNG or WebP, at least 480 × 480 pixels, up to 2 MB each.
      </p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Photo preview={preview} side="front" />
        <Photo preview={preview} side="back" />
      </div>
    </fieldset>
  );
}
