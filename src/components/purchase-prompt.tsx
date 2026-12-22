import { UserRoundCheck } from "lucide-react";
import { TicketButton } from "@/components/ticket-button";
import type { purchaseGate } from "@/lib/session";

export type PurchaseGate = Awaited<ReturnType<typeof purchaseGate>>;
export function PurchasePrompt({
  gate,
  next,
}: {
  gate: NonNullable<PurchaseGate>;
  next: string;
}) {
  const cart = next.endsWith("/cart");
  const signIn = gate === "sign-in";
  const action = cart ? "order" : "claim";
  return (
    <section
      className="grid min-w-0 gap-3 rounded-xl border border-border bg-surface p-4"
      aria-labelledby="checkout-access"
    >
      <h2
        id="checkout-access"
        className="flex items-center gap-2 text-lg font-bold"
      >
        <UserRoundCheck
          aria-hidden
          size={20}
          className="shrink-0 text-brand-text"
        />
        {signIn ? "Collector account required" : "Choose your username"}
      </h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {signIn
          ? "Online purchases require a verified email and a public username."
          : "Finish your collector profile once for all stores."}{" "}
        {cart
          ? "Your cart stays on this device. You’ll review it before sending."
          : "You’ll return to this event to choose your cards."}
      </p>
      <TicketButton
        href={
          (signIn ? "/join" : "/account/profile") +
          "?next=" +
          encodeURIComponent(next)
        }
      >
        {signIn ? "Sign in" : "Complete profile"} to {action}
      </TicketButton>
    </section>
  );
}
