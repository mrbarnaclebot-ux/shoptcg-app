"use client";

import { useEffect, useRef, useState } from "react";
import { lineButton } from "@/components/ticket-button";
import { resolve } from "./actions";
import { useFormStatus } from "react-dom";

type Action = "cancel" | "handed" | "released";
const labels = {
  cancel: "Cancel auction",
  handed: "Mark handed over",
  released: "Release item",
};
const consequences = {
  cancel: "The auction will end and the item will return to inventory.",
  handed: "This records the handoff and deducts one copy from stock.",
  released: "The win will be released and the item will return to inventory.",
};

function ConfirmationButtons({
  action,
  back,
}: {
  action: Action;
  back: () => void;
}) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap gap-3">
      <button className={lineButton} aria-busy={pending} disabled={pending}>
        {pending ? "Saving…" : "Confirm " + labels[action].toLowerCase()}
      </button>
      <button
        type="button"
        disabled={pending}
        className={lineButton}
        onClick={back}
      >
        Go back
      </button>
    </div>
  );
}

export function AuctionResolution({
  id,
  winner,
}: {
  id: string;
  winner: boolean;
}) {
  const [action, choose] = useState<Action | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const buttons = useRef<HTMLDivElement>(null);
  const previous = useRef<Action | null>(null);
  useEffect(() => {
    if (action) heading.current?.focus();
    else if (previous.current) {
      buttons.current
        ?.querySelector<HTMLButtonElement>(
          `[data-action="${previous.current}"]`,
        )
        ?.focus();
      previous.current = null;
    }
  }, [action]);
  if (!action)
    return (
      <div ref={buttons} className="flex flex-wrap gap-3">
        {(winner
          ? (["handed", "released"] as const)
          : (["cancel"] as const)
        ).map((key) => (
          <button
            key={key}
            type="button"
            data-action={key}
            className={lineButton}
            onClick={() => {
              previous.current = key;
              choose(key);
            }}
          >
            {labels[key]}
          </button>
        ))}
      </div>
    );
  return (
    <form
      action={resolve}
      className="grid gap-3 rounded-xl border border-border bg-surface p-4"
    >
      <h3 ref={heading} tabIndex={-1} className="text-lg font-bold">
        Confirm {labels[action].toLowerCase()}
      </h3>
      <p>{consequences[action]}</p>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      {action === "released" && (
        <label className="grid gap-2">
          Reason for releasing
          <input
            name="reason"
            required
            maxLength={300}
            className="rounded-lg border border-border-strong bg-bg p-3"
          />
        </label>
      )}
      <ConfirmationButtons action={action} back={() => choose(null)} />
    </form>
  );
}
