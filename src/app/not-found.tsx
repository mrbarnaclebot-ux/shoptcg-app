import { headers } from "next/headers";
import { Layers3 } from "lucide-react";
import { Suspense } from "react";
import { PublicFooter, PublicHeader } from "@/components/public-chrome";
import { TicketButton } from "@/components/ticket-button";
import { getDb } from "@/db";
import { getPublicStore, MISSING_HEADER, type Missing } from "@/lib/storefront";

export const metadata = { title: "Page not found", robots: { index: false } };
const SAYS: Record<Missing, [title: string, hint: string]> = {
  store: ["We can't find that store.", "Check the link on the table sign."],
  item: [
    "We can't find that item.",
    "The seller may have taken it off their store.",
  ],
  claim: [
    "We can't find that claim event.",
    "Check the link the seller shared.",
  ],
  request: [
    "We can't find that request.",
    "Open it on the phone you sent it from.",
  ],
};

// src/proxy.ts sends most 404s here, with the real status, and says in a
// request header what was missing. Anything else gets the plain page.
export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col">
      <PublicHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto grid w-full max-w-5xl flex-1 items-center content-center gap-12 px-6 py-14 md:grid-cols-[2fr_3fr]"
      >
        <div aria-hidden className="missing-card">
          <Layers3 size={42} />
          <span>404</span>
        </div>
        <div className="grid justify-items-start gap-5">
          <Suspense>
            <Says />
          </Suspense>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

async function Says() {
  const [what, slug] = ((await headers()).get(MISSING_HEADER) ?? "").split(" ");
  const known = Object.hasOwn(SAYS, what) ? (what as Missing) : null;
  // The header only words the page; the store is looked up, not trusted.
  const store =
    known && known !== "store" && slug
      ? await getPublicStore(getDb(), slug).catch(() => null)
      : null;
  const [title, hint] =
    known && (store || known === "store")
      ? SAYS[known]
      : ["We can't find that page.", null];
  return (
    <>
      <h1 className="font-display text-5xl font-black leading-none md:text-[4rem]">
        {title}
      </h1>
      {hint && (
        <p className="max-w-[44ch] text-lg text-muted-foreground">{hint}</p>
      )}
      {store ? (
        <TicketButton href={`/${store.slug}`}>
          Back to {store.name}
        </TicketButton>
      ) : (
        <TicketButton href="/">Go to tcgmart.app</TicketButton>
      )}
    </>
  );
}
