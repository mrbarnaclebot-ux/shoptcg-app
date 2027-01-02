"use client";

import { useState } from "react";
import { Segmented } from "@/components/segmented";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FULFIL_LABEL,
  offerKey,
  payLabel,
  type CheckoutErrors,
  type Fulfil,
  type PayWith,
} from "@/lib/checkout";
import type { Details } from "../buyer-details";

function Err({ id, msg }: { id: string; msg?: string }) {
  return msg ? (
    <p id={id} className="text-sm font-semibold text-danger">
      {msg}
    </p>
  ) : null;
}

/** Delivery or pickup, and how to pay, from what the store offers. */
export function CheckoutFields(props: {
  fulfils: readonly Fulfil[];
  pays: readonly PayWith[];
  note: string | null;
  /** Kept from last time on this phone. */
  saved: Details;
  errors: CheckoutErrors;
}) {
  const { fulfils, pays, saved, errors: e } = props;
  // One option is a fact the buyer reads, not a question.
  const [fulfil, setFulfil] = useState<Fulfil | "">(
    fulfils.length === 1 ? fulfils[0] : "",
  );
  const [pay, setPay] = useState<PayWith | "">(
    pays.length === 1 ? pays[0] : "",
  );
  const f = fulfil || null;
  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name="offer" value={offerKey(fulfils, pays)} />
      {fulfils.length > 1 && (
        <div>
          <Segmented
            label="How do you want it?"
            name="fulfil"
            value={fulfil}
            options={fulfils.map((x) => [x, FULFIL_LABEL[x]] as const)}
            onChange={setFulfil}
            error={e.fulfil && "fulfil-error"}
          />
          <Err id="fulfil-error" msg={e.fulfil} />
        </div>
      )}
      {fulfils.length === 1 && (
        <p className="font-semibold">
          <input type="hidden" name="fulfil" value={fulfils[0]} />
          {FULFIL_LABEL[fulfils[0]]} only
        </p>
      )}
      {f === "delivery" && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="address">Delivery address</Label>
          <Textarea
            id="address"
            name="address"
            rows={3}
            maxLength={300}
            autoComplete="street-address"
            defaultValue={saved.address}
            aria-invalid={e.address ? true : undefined}
            aria-describedby="address-error"
          />
          <Err id="address-error" msg={e.address} />
        </div>
      )}
      {f && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="phone">
            Phone{f === "delivery" ? "" : " (optional)"}
          </Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            defaultValue={saved.phone}
            maxLength={20}
            aria-invalid={e.phone ? true : undefined}
            aria-describedby="phone-help phone-error"
          />
          <p id="phone-help" className="text-sm text-muted-foreground">
            {f === "delivery"
              ? "For the seller and the courier."
              : "So the seller can reach you about pickup."}
          </p>
          <Err id="phone-error" msg={e.phone} />
        </div>
      )}
      {pays.length > 1 && (
        <div>
          <Segmented
            label="How will you pay?"
            name="payWith"
            value={pay}
            options={pays.map((x) => [x, payLabel(x, f)] as const)}
            onChange={setPay}
            error={e.payWith && "pay-error"}
          />
          <Err id="pay-error" msg={e.payWith} />
        </div>
      )}
      {pays.length === 1 && (
        <p className="font-semibold">
          <input type="hidden" name="payWith" value={pays[0]} />
          Pay by {payLabel(pays[0], f).toLowerCase()}
        </p>
      )}
      {pay === "transfer" && (
        <p
          role="status"
          className="rounded-xl border border-current p-3 text-sm"
        >
          <strong className="block">
            Pay within 24 hours of placing your order
          </strong>
          Bank details appear after checkout. Ask the seller to mark your
          transfer paid before the deadline or the cards will automatically
          return to the store.
        </p>
      )}
      {props.note && (
        <p className="text-sm whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">
          {props.note}
        </p>
      )}
    </div>
  );
}
