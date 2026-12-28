import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "More" };

export default function MorePage() {
  return (
    <section className="hidden lg:grid content-start gap-4">
      <h1 className="font-display text-4xl font-black">Store tools</h1>
      <p className="text-muted-foreground">
        Manage availability, pricing and your public storefront.
      </p>
      <Link
        className="rounded-xl border border-border bg-surface p-5 font-bold hover:border-brand"
        href="/dashboard/settings/promotions"
      >
        Storewide sale →
        <span className="mt-2 block font-normal text-muted-foreground">
          Preview discounts, set an end time or manage an active sale.
        </span>
      </Link>
      <Link href="/account?tab=settings" className="underline">
        Account settings
      </Link>
    </section>
  );
}
