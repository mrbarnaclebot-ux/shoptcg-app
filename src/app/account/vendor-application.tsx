"use client";
import { useActionState } from "react";
import { TicketButton } from "@/components/ticket-button";
import { VendorIdFields } from "./vendor-id-fields";
import { apply } from "./actions";
export function VendorApplication({
  panel,
  field,
}: {
  panel: string;
  field: string;
}) {
  const [state, send, pending] = useActionState(apply, {});
  return (
    <form
      className={panel}
      action={send}
      aria-busy={pending}
      onReset={(event) => event.preventDefault()}
    >
      <h3 className="text-lg font-semibold">Request vendor access</h3>
      <p className="text-sm text-muted-foreground">
        One review covers store sales and auctions.
      </p>
      <label className="font-medium">
        Instagram profile link
        <input
          className={field}
          name="instagram"
          type="url"
          required
          maxLength={200}
          placeholder="https://www.instagram.com/yourname/"
          autoComplete="url"
        />
      </label>
      <VendorIdFields field={field} />
      {state.error && (
        <p role="alert" className="text-danger">
          {state.error}
        </p>
      )}
      <TicketButton type="submit" disabled={pending}>
        {pending ? "Submitting…" : "Submit for review"}
      </TicketButton>
    </form>
  );
}
