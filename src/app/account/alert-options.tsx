"use client";
import { useState } from "react";
import { subscribePush } from "@/app/dashboard/requests/alerts";
import { saveAlerts } from "./actions";
import { lineButton } from "@/components/ticket-button";
export function AlertOptions({
  enabled,
  email,
  publicKey,
}: {
  enabled: boolean;
  email: boolean;
  publicKey: string | null;
}) {
  const [note, say] = useState(""),
    [saving, set] = useState(false);
  return (
    <form
      className="grid gap-2 rounded-xl border border-border p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget),
          push = publicKey ? data.has("push") : enabled;
        set(true);
        say("");
        try {
          if (push && publicKey) {
            await navigator.serviceWorker.register("/sw.js");
            if (await subscribePush(publicKey)) throw Error();
          }
          await saveAlerts(push, data.has("email"));
          say("Auction alerts saved.");
        } catch {
          say(
            "Couldn’t save. Check notification permissions or turn off push and retry.",
          );
        } finally {
          set(false);
        }
      }}
    >
      <h3 className="text-lg font-bold">Auction alerts</h3>
      <p className="text-sm">
        Wins, winning bids and second-chance offers arrive by email.
      </p>
      <label className="flex items-center min-h-11 gap-3">
        <input
          className="size-5"
          type="checkbox"
          name="email"
          defaultChecked={email}
        />
        Email me about outbids and pending handoffs
      </label>
      {publicKey ? (
        <label className="flex items-center min-h-11 gap-3">
          <input
            className="size-5"
            name="push"
            type="checkbox"
            defaultChecked={enabled}
          />
          Push alerts for bids, watched auctions and handoffs
        </label>
      ) : (
        <p className="text-sm">Push alerts are unavailable.</p>
      )}
      <button className={lineButton} disabled={saving}>
        Save auction alerts
      </button>
      <p role="status">{note}</p>
    </form>
  );
}
