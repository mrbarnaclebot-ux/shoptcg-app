"use client";

// Adapted from Watermelon UI "Stepper" (MIT, registry.watermelon.sh/r/stepper.json).
// Changes: one square-cut box with a cut-line border (Show floor), poster-face
// digits, brand tokens instead of hard-coded greys, lucide icons instead of
// react-icons, critically damped digits (no overshoot, no blur), a labelled
// group with a polite live value and 44px targets. CSS keeps the transition
// interruptible and respects the device's reduced-motion preference.
import { Minus, Plus } from "lucide-react";
import { useState } from "react";

export function Stepper(props: {
  value: number;
  min?: number;
  max?: number;
  label: string;
  onStep: (delta: 1 | -1) => void;
}) {
  const { value, min = 0, max = 9999 } = props;
  const [dir, setDir] = useState(0);
  const step = (delta: 1 | -1) => {
    setDir(delta);
    props.onStep(delta);
  };
  const btn =
    "grid size-11 place-items-center transition-colors duration-150 hover:bg-[color-mix(in_oklch,currentColor_10%,transparent)] active:translate-y-px disabled:opacity-35 focus-visible:outline-offset-[-2px]";
  return (
    <div
      role="group"
      aria-label={props.label}
      className="inline-flex items-center shadow-[inset_0_0_0_1.5px_var(--border-strong)]"
    >
      <button
        type="button"
        className={btn}
        aria-label="One fewer"
        disabled={value <= min}
        onClick={() => step(-1)}
      >
        <Minus aria-hidden className="size-5" />
      </button>
      <span className="font-display num relative flex h-11 w-11 items-center justify-center overflow-hidden text-[1.375rem] font-extrabold">
        <output aria-live="polite" className="sr-only">
          {value}
        </output>
        <span
          key={value}
          aria-hidden
          className="quantity-value"
          data-direction={dir}
        >
          {value}
        </span>
      </span>
      <button
        type="button"
        className={btn}
        aria-label="One more"
        disabled={value >= max}
        onClick={() => step(1)}
      >
        <Plus aria-hidden className="size-5" />
      </button>
    </div>
  );
}
