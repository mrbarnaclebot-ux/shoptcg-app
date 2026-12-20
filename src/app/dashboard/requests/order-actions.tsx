"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, RotateCcw } from "lucide-react";
import { lineButton, TicketButton } from "@/components/ticket-button";
import { updateOrder } from "./actions";
export function OrderActions({
  id,
  accepted,
  lines,
  detail = false,
  disabled = false,
}: {
  id: string;
  accepted: boolean;
  lines: { name: string; qty: number; listingId: string }[];
  detail?: boolean;
  disabled?: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, start] = useTransition();
  const [error, fail] = useState("");
  const href = "/dashboard/requests/" + id;
  function submit(action: "accept" | "unclaim") {
    fail("");
    start(async () => {
      const ok = await updateOrder(id, action).catch(() => null);
      if (!ok)
        fail(
          ok === null
            ? "Connection lost. Check this order before trying again."
            : "This order changed. Refresh to see its current status.",
        );
      dialog.current?.close();
      if (ok && detail && action === "unclaim")
        router.push("/dashboard?released=1#recent");
      else router.refresh();
    });
  }
  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={busy}>
      {!accepted && (
        <TicketButton
          disabled={disabled || busy}
          onClick={() => submit("accept")}
        >
          {busy ? "Saving…" : "Accept order"}
        </TicketButton>
      )}
      {!detail && (
        <Link className={lineButton} href={href}>
          Review order
        </Link>
      )}
      <Link
        href={detail ? "#payment" : href + "#payment"}
        className={lineButton}
      >
        <Check size={18} aria-hidden />
        Mark paid
      </Link>
      <button
        type="button"
        disabled={busy || disabled}
        className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold underline underline-offset-4"
        onClick={() => dialog.current?.showModal()}
      >
        <RotateCcw size={16} aria-hidden />
        Mark unclaimed
      </button>
      {error && <p role="alert">{error}</p>}
      <dialog
        aria-label="Release this order"
        className="m-auto w-[min(92vw,28rem)] max-h-[85dvh] overflow-auto rounded-xl border border-border bg-surface p-5 text-text backdrop:bg-black/75"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 className="text-xl font-bold">Mark the whole order unclaimed?</h2>
        <p className="my-3 text-sm">
          This releases all reserved copies without recording a sale. Visible
          listings become available again. Hidden listings stay hidden.
        </p>
        <ul className="mb-4 divide-y divide-border">
          {lines.map((l) => (
            <li key={l.listingId} className="flex items-baseline gap-3 py-2">
              <strong className="shrink-0 tabular-nums">{l.qty} ×</strong>
              <span className="[overflow-wrap:anywhere]">{l.name}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button
            className={lineButton}
            type="button"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Keep order
          </button>
          <button
            type="button"
            className={lineButton + " text-danger"}
            disabled={disabled || busy}
            onClick={() => submit("unclaim")}
          >
            {busy ? "Releasing…" : "Release all items"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
