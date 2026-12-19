"use client";

import { useState, type ChangeEvent } from "react";
import { ID_MAX_BYTES } from "@/lib/vendor-files";

export function VendorIdFields({ field }: { field: string }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  function check(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const error =
      input.files?.[0] && input.files[0].size > ID_MAX_BYTES
        ? "This image is over 2 MB. Choose a smaller file."
        : "";
    input.setCustomValidity(error);
    setErrors((previous) => ({ ...previous, [input.name]: error }));
  }
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="font-medium">Identity document</legend>
      <p className="text-sm text-muted-foreground">
        Upload clear photos of both sides. Only admins can view them during
        review. Images are removed when the application is reviewed or
        withdrawn.
      </p>
      {(["front", "back"] as const).map((side) => (
        <label key={side} className="text-sm font-medium">
          {side === "front" ? "ID front" : "ID back"}
          <input
            className={
              field +
              " min-w-0 file:mr-3 file:rounded file:border-0 file:bg-brand/15 file:px-2 file:py-1 file:text-text"
            }
            type="file"
            name={side}
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={check}
            aria-describedby={errors[side] ? side + "-error" : "id-format"}
          />
          {errors[side] && (
            <span
              id={side + "-error"}
              role="alert"
              className="block mt-1 text-danger"
            >
              {errors[side]}
            </span>
          )}
        </label>
      ))}
      <p id="id-format" className="text-xs text-muted-foreground">
        JPEG, PNG or WebP · 2 MB per image
      </p>
    </fieldset>
  );
}
