"use client";

import { useEffect, useRef, useState } from "react";
import { lineButton } from "@/components/ticket-button";
import { resolve } from "./actions";
import { useFormStatus } from "react-dom";

type Action = "cancel" | "handed" | "released" | "offer";
const labels = {
  cancel: "Cancel auction",
  handed: "Mark handed over",
  released: "Mark unclaimed",
  offer: "Offer to runner-up",
};
const consequences = {
  cancel: "The auction will end and the item will return to inventory.",
  handed:
    "Confirm you received payment and handed over the card. This deducts one copy from stock.",
  offer:
    "This ends the original win. The runner-up has 24 hours to accept their own last bid. The card stays reserved until they respond or the offer expires.",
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
  reference,
  offerPrice,
}: {
  reference: string | null;
  offerPrice: string | null;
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
          ? offerPrice
            ? (["handed", "released", "offer"] as const)
            : (["handed", "released"] as const)
          : (["cancel"] as const)
        ).map((key) => (
          <button
            key={key}
            type="button"
            data-action={key}
            className={
              key === "cancel"
                ? "min-h-11 text-sm text-muted-foreground underline hover:text-danger"
                : lineButton
            }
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
      <p>
        {action === "offer" && <strong>Offer {offerPrice}. </strong>}
        {consequences[action]}
      </p>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="reference" value={reference ?? ""} />
      {(action === "released" || action === "offer") && (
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
