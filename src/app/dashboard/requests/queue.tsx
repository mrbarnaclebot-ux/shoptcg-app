import { RecentOrders } from "./recent-orders";
import { Inbox } from "lucide-react";
import Link from "next/link";
import { SectionMark } from "@/components/section-mark";
import { lineButton } from "@/components/ticket-button";
import { getDb } from "@/db";
import { vapid } from "@/lib/push";
import { usd } from "@/lib/format";
import {
  waitingCount,
  storeQueue,
  type QueueTicket as Row,
} from "@/lib/request-reads";
import { salesOn } from "@/lib/sales";
import { modeCopy, type SellingMode } from "@/lib/selling-mode";
import { sellerTimeZone } from "@/lib/session";
import { AlertsRow, InstallNudge } from "./alerts";
import { QueueLive, QueueTicket, SendTestRequest } from "./queue-live";

// Only what the ticket draws crosses to the client: the email stays on the server.
const view = (t: Row) => ({
  id: t.id,
  code: t.code,
  buyerName: t.buyerName,
  isTest: t.isTest,
  createdAt: t.createdAt.getTime(),
  expiresAt: t.expiresAt?.getTime() ?? null,
  onlineOrder: t.onlineOrder,
  accepted: !!t.acceptedAt,
  lines: t.lines,
});

export async function RequestQueue({
  storeId,
  mode,
  filters,
}: {
  filters: Record<string, string | string[] | undefined>;
  storeId: string;
  mode: SellingMode;
}) {
  const tz = await sellerTimeZone();
  const page = Math.max(0, Math.min(100000, Number(filters.waiting) | 0));
  const count = await waitingCount(getDb(), storeId, { tests: true });
  const viewFilter =
    filters.orders === "new" || filters.orders === "awaiting"
      ? filters.orders
      : "all";
  const waitingLink = (p: number) =>
    "/dashboard?orders=" + viewFilter + "&waiting=" + p + "#requests-h";
  const queue = await storeQueue(getDb(), storeId, tz, page, viewFilter).catch(
    (err) => {
      console.error("[queue] load failed", err);
      return null;
    },
  );
  const sold = (await salesOn(getDb(), storeId, tz).catch(() => [])).filter(
    (s) => !s.voided,
  );
  const takings = sold.reduce((sum, s) => sum + Number(s.total), 0);
  return (
    <section aria-labelledby="requests-h" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionMark className="w-auto" n={1} id="requests-h" icon={Inbox}>
          {mode === "online" ? "Store orders" : "Requests"}
        </SectionMark>
        {queue && <QueueLive pending={count} />}
      </div>
      {mode === "table" && <AlertsRow publicKey={vapid()?.publicKey ?? null} />}
      {queue ? (
        <>
          {(mode === "online" || viewFilter !== "all") && (
            <nav
              aria-label="Order status"
              className="flex flex-wrap gap-1 text-sm font-semibold"
            >
              {[
                ["all", "Waiting (" + count + ")"],
                ["new", "New"],
                ["awaiting", "Awaiting payment"],
              ].map(([id, label]) => (
                <Link
                  key={id}
                  className="inline-flex min-h-11 items-center rounded-lg px-2 aria-[current=page]:bg-brand aria-[current=page]:text-on-brand"
                  aria-current={id === viewFilter ? "page" : undefined}
                  href={"/dashboard?orders=" + id + "#requests-h"}
                >
                  {label}
                </Link>
              ))}
              <Link
                className="inline-flex min-h-11 items-center gap-1 px-2 underline"
                href="#recent"
              >
                Recent orders
              </Link>
            </nav>
          )}
          {queue.pending.length ? (
            <ul className="flex flex-col gap-5">
              {queue.pending.map((t) => (
                <QueueTicket key={t.id} t={view(t)} />
              ))}
            </ul>
          ) : page ? (
            <Link href="/dashboard">Back to the first page</Link>
          ) : mode === "online" ? (
            <p className="text-lg font-semibold">
              {viewFilter === "all"
                ? "No orders waiting"
                : viewFilter === "new"
                  ? "No new orders"
                  : "No orders awaiting payment"}
            </p>
          ) : (
            <Empty mode={mode} />
          )}
          {(page > 0 || queue.more) && (
            <nav aria-label="Waiting orders" className="flex justify-between">
              {page > 0 && (
                <Link className={lineButton} href={waitingLink(page - 1)}>
                  Previous
                </Link>
              )}
              {queue.more && (
                <Link className={lineButton} href={waitingLink(page + 1)}>
                  Next waiting orders
                </Link>
              )}
            </nav>
          )}
          {queue.expired.length > 0 && (
            <details className="border-t border-border pt-3">
              <summary className="min-h-11 cursor-pointer font-semibold">
                Expired today ({queue.expired.length})
              </summary>
              <p className="mb-2 text-muted-foreground">
                Hold ended. Items are back in stock.
              </p>
              <ul className="text-sm">
                {queue.expired.map((t) => (
                  <li key={t.id} className="border-t border-border">
                    <Link
                      href={`/dashboard/requests/${t.id}`}
                      className="flex min-h-11 items-center justify-between py-2 hover:bg-surface"
                    >
                      {t.buyerName ?? "Buyer"}
                      <span className="num text-muted-foreground">
                        {t.code}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {sold.length > 0 && (
            <Link
              href="/dashboard/sales"
              className="num min-h-11 self-start py-2 font-semibold underline decoration-brand decoration-[1.5px] underline-offset-[5px]"
            >
              Today: {sold.length} {sold.length === 1 ? "sale" : "sales"},{" "}
              {usd(takings)}
            </Link>
          )}
        </>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p>Couldn&apos;t load requests.</p>
          <Link href="/dashboard" className={lineButton}>
            Try again
          </Link>
        </div>
      )}
      {/* Below the tickets, so a request is never pushed down (UI-SPEC 10). */}
      <RecentOrders
        online={mode === "online" || viewFilter !== "all"}
        storeId={storeId}
        filters={filters}
      />
      {mode === "online" && (
        <AlertsRow online publicKey={vapid()?.publicKey ?? null} />
      )}
      <InstallNudge />
    </section>
  );
}

function Empty({ mode }: { mode: SellingMode }) {
  return (
    <div className="flex flex-col items-start gap-3 border-t border-dashed border-border-strong pt-5">
      <p className="font-display text-[2rem] leading-none font-extrabold">
        No requests yet.
      </p>
      <p className="max-w-[44ch] text-muted-foreground">
        {modeCopy(mode).queueEmpty}
      </p>
      <div className="mt-1 flex flex-wrap gap-3">
        <Link href="/dashboard/inventory" className={lineButton}>
          Go to inventory
        </Link>
        {modeCopy(mode).showTable && (
          <Link href="/dashboard/sign" className={lineButton}>
            Print table sign
          </Link>
        )}
        <SendTestRequest />
      </div>
    </div>
  );
}
