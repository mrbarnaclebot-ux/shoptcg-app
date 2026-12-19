import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "More" };

export default function MorePage() {
  return (
    <section className="hidden lg:grid gap-4">
      <h1 className="font-display text-4xl font-black">Store tools</h1>
      <p className="text-muted-foreground">
        Choose a section from the menu to manage your store.
      </p>
      <Link href="/account?tab=settings" className="underline">
        Account settings
      </Link>
    </section>
  );
}
