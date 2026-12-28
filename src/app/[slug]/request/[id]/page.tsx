import { LocalTime } from "@/components/local-time";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ReceiptSummary } from "@/components/receipt-summary";
import { RequestLines } from "@/components/request-lines";
import { ShowMoment } from "@/components/show-moment";
import { StubValue, Ticket } from "@/components/ticket";
import { lineButton } from "@/components/ticket-button";
import { receiptTime } from "@/lib/format";
import { getDb } from "@/db";
import { readBuyerSid } from "@/lib/buyer-session";
import { FULFIL_LABEL, payLabel } from "@/lib/checkout";
import { buyerRequest } from "@/lib/request-reads";
import { saleForRequest } from "@/lib/sales";
import { modeCopy } from "@/lib/selling-mode";
import { UUID } from "@/lib/storefront";
import { goneText } from "@/lib/toast";
import { orderMessage, waLink } from "@/lib/whatsapp";
import { CopyButton } from "../../list-island";
import { storeOr404 } from "../../store-lookup";
import {
  CancelRequest,
  HoldClock,
  HoldWarning,
  ReceiptNote,
  RequestLive,
  SendAgain,
} from "./request-live";

// Reads the buyer's cookie before any Suspense boundary so a stranger gets a real 404.
export const instant = false;

export const metadata: Metadata = {
  title: "Your request",
  robots: { index: false },
};

const COPY = {
  unclaimed: {
    title: "Order unclaimed",
    sub: "The store released the reserved items without recording payment. Contact the seller if you already paid.",
  },
  declined: {
    title: "The seller couldn't do this one.",
    sub: "", // By selling mode: modeCopy().declined.
  },
  expired: {
    title: "Your hold ended.",
    sub: "We released the items so other buyers can see them. If they're still there, you can send again.",
  },
  cancelled: {
    title: "Request cancelled.",
    sub: "Your items are back in the store.",
  },
};

export default async function RequestPage({
  params,
}: PageProps<"/[slug]/request/[id]">) {
  const { slug, id } = await params;
  const store = await storeOr404(slug);
  const sid = await readBuyerSid();
  const r = sid && UUID.test(id) ? await buyerRequest(getDb(), id, sid) : null;
  if (!r || r.slug !== slug) notFound();
  if (r.status === "confirmed") return <Sold requestId={r.id} slug={slug} />;
  const copy = modeCopy(r.sellingMode);
  const soon = copy.holdSoon(r.tableLabel);
  const gone = r.removedItems.length ? goneText(r.removedItems) : null;
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-5 px-4 pt-6 pb-16 md:pt-10">
      <RequestLive
        id={r.id}
        slug={slug}
        status={r.status}
        lines={r.lines}
        removed={r.removedItems}
      />
      {/* Still waiting or lapsed: the store is one tap away; the rest end on a button. */}
      {(r.status === "pending" || r.status === "expired") && (
        <Link
          href={`/${slug}`}
          className="-mb-2 flex min-h-11 items-center gap-2 self-start font-semibold break-words"
        >
          <ArrowLeft aria-hidden className="size-5 shrink-0" />
          Back to {store.name}
        </Link>
      )}
      {r.status === "declined" && gone && !r.lines.length ? (
        // Removing its last item closed it; that, not a decline, is the news.
        <Ended
          title={gone}
          sub="Nothing else was on your request, so it's closed."
          action={
            <Link href={`/${slug}`} className={lineButton}>
              Back to store
            </Link>
          }
        />
      ) : r.status === "pending" ? (
        <>
          <Ticket
            as="div"
            stub={
              r.expiresAt && !r.onlineOrder ? (
                <>
                  {/* Where to walk to, from the first minute, not the last three. */}
                  {copy.showTable && r.tableLabel && (
                    <StubValue k="Table" v={r.tableLabel} testId="stub-table" />
                  )}
                  <HoldClock at={r.expiresAt.getTime()} soon={soon} />
                </>
              ) : undefined
            }
          >
            {/* break-words, not anywhere: a long name wraps between words. */}
            <h1 className="font-display text-[clamp(1.75rem,8vw,2.5rem)] leading-[0.9] font-black text-balance break-words">
              Sent to {store.name}
            </h1>
            <p role="status" className="mt-2 mb-4 text-muted-foreground">
              {r.acceptedAt
                ? "Awaiting payment. The store accepted your order. Your items remain reserved."
                : copy.sentNext}
            </p>
            {r.onlineOrder && r.expiresAt && (
              <div className="mb-4 grid gap-1 border-l-4 border-current pl-3 text-sm">
                <strong>24-hour payment deadline</strong>
                <LocalTime value={r.expiresAt} />
                <HoldClock at={r.expiresAt.getTime()} soon={soon} />
                The cards return to the store automatically unless the seller
                marks this order paid by then. If you’ve transferred the money,
                send the seller your order code now. Check with them before
                paying again.
              </div>
            )}
            <p className="text-sm font-semibold">{copy.codeLabel}</p>
            <p
              data-testid="request-code"
              className="font-display num text-[4.5rem] leading-none font-black select-all"
            >
              {r.code}
            </p>
            {/* A table buyer shows the screen; an online one pastes it somewhere. */}
            {r.sellingMode === "online" && (
              <CopyButton text={r.code} label="Copy code" />
            )}
            {r.expiresAt && (
              <HoldWarning at={r.expiresAt.getTime()} soon={soon} />
            )}
            {gone && (
              <p className="mt-4 font-semibold text-brand-text">{gone}</p>
            )}
            <Checkout r={r} />
            {r.whatsapp && (
              <a
                href={waLink(
                  r.whatsapp,
                  orderMessage(
                    store.name,
                    r.code,
                    r.lines,
                    r.payWith === "transfer",
                  ),
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={`${lineButton} mt-4`}
              >
                Message the seller on WhatsApp
              </a>
            )}
            <RequestLines lines={r.lines} />
          </Ticket>
          <CancelRequest id={r.id} />
        </>
      ) : (
        <Ended
          {...COPY[r.status]}
          sub={
            r.status === "expired" && r.onlineOrder
              ? "The 24-hour payment window ended and the cards were released. If you already paid, contact the seller before placing another order."
              : r.status === "declined"
                ? copy.declined
                : COPY[r.status].sub
          }
          action={
            r.status === "expired" ? (
              <SendAgain slug={slug} lines={r.lines} />
            ) : (
              <Link href={`/${slug}`} className={lineButton}>
                Back to store
              </Link>
            )
          }
        />
      )}
    </main>
  );
}

async function Sold(props: { requestId: string; slug: string }) {
  const sale = await saleForRequest(getDb(), props.requestId);
  if (!sale) notFound();
  if (sale.voided)
    return (
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-5 px-4 pt-6 pb-16 md:pt-10">
        <Ended
          title="This sale was voided."
          sub={`${sale.storeName} voided receipt ${sale.receiptNo}. Ask the seller if you have questions.`}
          action={
            <Link href={`/${props.slug}`} className={lineButton}>
              Back to store
            </Link>
          }
        />
        <ReceiptSummary sale={sale} />
      </main>
    );
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-5 px-4 pt-6 pb-16 md:pt-10">
      <h1 className="sr-only">Your receipt</h1>
      <ShowMoment
        stamp="SOLD"
        headline="Sold. Enjoy your cards!"
        no={sale.receiptNo}
      >
        <p className="font-semibold [overflow-wrap:anywhere]">
          {sale.storeName}. {receiptTime(sale.createdAt, sale.timeZone)}.
          Receipt {sale.receiptNo}
        </p>
        <ReceiptSummary sale={sale} />
      </ShowMoment>
      {sale.buyerEmail && (
        <ReceiptNote status={sale.emailStatus} email={sale.buyerEmail} />
      )}
      <Link href={`/${props.slug}`} className={`${lineButton} self-start`}>
        Back to store
      </Link>
    </main>
  );
}

function Checkout({
  r,
}: {
  r: NonNullable<Awaited<ReturnType<typeof buyerRequest>>>;
}) {
  if (!r.fulfil && !r.payWith) return null;
  const how = [
    r.fulfil && FULFIL_LABEL[r.fulfil],
    r.payWith && payLabel(r.payWith, r.fulfil),
  ].filter(Boolean);
  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
      <p className="font-semibold">{how.join(" · ")}</p>
      {r.deliveryAddress && (
        <p className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">
          To {r.deliveryAddress}
        </p>
      )}
      {r.bankDetails && (
        <section
          aria-labelledby="bank-h"
          className="flex flex-col gap-2 bg-bg p-4 shadow-[inset_0_0_0_1.5px_var(--border-strong)]"
        >
          <h2 id="bank-h" className="font-semibold">
            Pay by bank transfer
          </h2>
          {/* select-all: one press selects it where the clipboard is refused. */}
          <p
            data-testid="bank-details"
            className="num whitespace-pre-line select-all [overflow-wrap:anywhere]"
          >
            {r.bankDetails}
          </p>
          <CopyButton text={r.bankDetails} label="Copy bank details" />
          <p className="text-sm text-muted-foreground">
            Use {r.code} as the reference. The seller confirms your order once
            the money arrives.
          </p>
        </section>
      )}
    </div>
  );
}

function Ended(props: { title: string; sub: string; action: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="font-display text-[3rem] leading-[0.9] font-black text-balance">
        {props.title}
      </h1>
      <p className="text-muted-foreground">{props.sub}</p>
      {props.action}
    </div>
  );
}
