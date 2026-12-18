import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, and, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/session";
import { access, latestApplication } from "@/lib/access";
import { hasPassword } from "@/lib/password";
import { isAdminEmail } from "@/lib/admin";
import { lots } from "@/lib/auctions";
import {
  Link2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  ReceiptText,
} from "lucide-react";
import { RefreshAt } from "@/components/refresh-at";
import { AccountShell, sections, type Tab } from "./navigation";
import { AuctionRow, EmptyActivity } from "./activity";
import { getDb } from "@/db";
import { request, sale, saleVoid, store } from "@/db/schema";
import { lineButton, TicketButton } from "@/components/ticket-button";

import {
  ChangeEmail,
  DeleteAccount,
} from "../dashboard/settings/account-forms";
import { ChangePassword } from "../dashboard/settings/change-password";
import { apply, withdraw, requestProof, linkOrder } from "./actions";

export const metadata = { title: "My account", robots: { index: false } };
type Props = PageProps<"/account">;
export default function AccountPage(props: Props) {
  return (
    <Suspense
      fallback={
        <p className="mx-auto mt-16" role="status">
          Loading your account…
        </p>
      }
    >
      <Collector {...props} />
    </Suspense>
  );
}
const field =
  "block border border-white/25 bg-bg rounded-[8px] mt-1.5 w-full p-3 focus-visible:outline-brand";
const panel =
  "grid min-w-0 gap-4 rounded-[16px] border border-white/10 bg-surface p-5 sm:p-6";
async function Collector({ searchParams }: Props) {
  const q = await searchParams;
  const tab: Tab =
    typeof q.tab === "string" &&
    (q.tab === "apply" || Object.hasOwn(sections, q.tab))
      ? (q.tab as Tab)
      : "bids";
  const u = await getCurrentUser();
  if (!u) redirect("/join?next=" + encodeURIComponent("/account?tab=" + tab));
  const db = getDb();
  const [grant, last, [shop]] = await Promise.all([
    access(db, u.id),
    latestApplication(db, u.id),
    db
      .select({
        name: store.name,
        slug: store.slug,
        avatarUrl: store.avatarUrl,
        suspendedAt: store.suspendedAt,
      })
      .from(store)
      .where(eq(store.ownerUserId, u.id))
      .limit(1),
  ]);
  const reviewed = grant?.reviewed;
  const canApply = !reviewed || !grant.vendor || !grant.auctioneer;
  const page = Math.max(0, Math.min(10000, Number(q.page) | 0));
  const rows =
    tab === "apply" || tab === "settings"
      ? []
      : await lots(db, { viewer: u.id, tab, offset: 40 * page, limit: 41 });
  const orders =
    tab === "orders"
      ? await db
          .select({
            id: request.id,
            code: request.code,
            status: request.status,
            date: request.createdAt,
            name: store.name,
            slug: store.slug,
            original: sale.storeName,
            total: sale.total,
            receipt: sale.receiptNo,
            voided: saleVoid.createdAt,
            items: sql<
              string | null
            >`(select string_agg(qty::text||' × '||name,', ' order by line_no) from sale_line where sale_id=${sale.id})`,
          })
          .from(request)
          .innerJoin(store, eq(store.id, request.storeId))
          .leftJoin(sale, eq(sale.requestId, request.id))
          .leftJoin(saleVoid, eq(saleVoid.saleId, sale.id))
          .where(
            and(
              eq(request.buyerUserId, u.id),
              eq(request.isTest, false),
              eq(request.walkUp, false),
            ),
          )
          .orderBy(desc(request.createdAt), request.id)
          .limit(41)
          .offset(page * 40)
      : [];
  const more = rows.length > 40 || orders.length > 40;
  return (
    <AccountShell
      tab={tab}
      email={u.email}
      admin={isAdminEmail(u.email)}
      grant={grant}
      shop={shop}
      pending={!!last && !last.decision}
    >
      {tab === "apply" ? (
        <>
          <h2 className="font-display text-3xl font-black">
            {reviewed ? "Seller access" : "Seller verification"}
          </h2>
          {grant && (
            <div className={panel}>
              <h3 className="font-semibold">
                {shop?.name ?? "Your seller account"}
              </h3>
              {(["vendor", "auctioneer"] as const).map((role) => (
                <div
                  key={role}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-sm"
                >
                  <span>
                    {role === "vendor" ? "Store vendor" : "Auctioneer"}
                  </span>
                  <strong
                    className={
                      grant[role] && !shop?.suspendedAt
                        ? "text-success"
                        : "text-muted-foreground"
                    }
                  >
                    {shop?.suspendedAt
                      ? "Suspended"
                      : grant[role]
                        ? reviewed
                          ? "Verified"
                          : "Active · unverified"
                        : "Not enabled"}
                  </strong>
                </div>
              ))}
            </div>
          )}
          {q.wait && (
            <p role="alert">Wait 30 seconds before submitting again.</p>
          )}
          {q.invalid && (
            <p role="alert">Complete the application and accept the rules.</p>
          )}
          {last && last.decision !== "approved" && (
            <div className={panel}>
              <strong>
                {last.name} ·{" "}
                {last.role === "both"
                  ? "Vendor and auctioneer"
                  : last.role === "vendor"
                    ? "Store vendor"
                    : "Auctioneer"}{" "}
                ·{" "}
                {last.decision
                  ? {
                      declined: "Declined",
                      changes: "Changes requested",
                      withdrawn: "Withdrawn",
                    }[last.decision]
                  : "Pending review"}
              </strong>
              <p>{last.feedback}</p>
              {!last.decision && (
                <form action={withdraw}>
                  <input type="hidden" name="id" value={last.id} />
                  <button className="underline py-2">
                    Withdraw application
                  </button>
                </form>
              )}
            </div>
          )}
          {canApply && !shop?.suspendedAt && (!last || last.decision) && (
            <form className={panel} action={apply}>
              {reviewed && (
                <h3 className="text-lg font-semibold">
                  Request {grant.vendor ? "auctioneer" : "vendor"} access
                </h3>
              )}
              <p className="text-sm text-muted-foreground">
                Store vendors sell at fixed prices and run claim events.
                Auctioneers publish timed auctions. An administrator reviews
                each request.
              </p>
              <label>
                Access
                <select
                  name="role"
                  className={field}
                  defaultValue={
                    reviewed
                      ? grant.vendor
                        ? "auctioneer"
                        : "vendor"
                      : last?.role
                  }
                >
                  {(!reviewed || !grant.vendor) && (
                    <option value="vendor">Store vendor</option>
                  )}
                  {(!reviewed || !grant.auctioneer) && (
                    <option value="auctioneer">Auctioneer</option>
                  )}
                  {!reviewed && <option value="both">Both</option>}
                </select>
              </label>
              <label>
                Public store name
                <input
                  className={field}
                  required
                  name="name"
                  maxLength={80}
                  defaultValue={shop?.name ?? last?.name}
                />
              </label>
              <label>
                Country or region
                <input
                  className={field}
                  required
                  name="region"
                  maxLength={80}
                  defaultValue={last?.region}
                />
              </label>
              <label>
                Describe your trading activity and include a public link or
                reference
                <textarea
                  className={field}
                  required
                  minLength={5}
                  maxLength={1000}
                  name="evidence"
                  defaultValue={last?.evidence}
                />
              </label>
              <label>
                <input type="checkbox" required name="agree" /> I agree to the{" "}
                <Link className="underline" href="/terms">
                  store and fair bidding rules
                </Link>
                .
              </label>
              <TicketButton type="submit">Submit for review</TicketButton>
            </form>
          )}
        </>
      ) : tab === "settings" ? (
        <>
          <h2 className="font-display text-3xl font-black">Account settings</h2>
          {(await hasPassword(db, u.id)) ? (
            <>
              <div className={panel}>
                <ChangePassword />
              </div>
              <div className={panel}>
                <ChangeEmail />
              </div>
              <DeleteAccount />
            </>
          ) : (
            <>
              <div className={panel}>
                <KeyRound aria-hidden className="text-brand-text" />
                <p>
                  Set a password to manage your email or delete your account.
                </p>
                <Link href="/welcome" className={lineButton}>
                  Set password
                </Link>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          {tab === "orders" && (
            <>
              <details
                open={!!q.link}
                className="rounded-[12px] border border-white/15 px-5 py-4 open:bg-surface"
              >
                <summary className="font-semibold cursor-pointer">
                  <Link2
                    size={18}
                    aria-hidden
                    className="mx-2 inline text-brand-text"
                  />
                  Link a past order
                </summary>
                <p className="my-4">
                  For a completed guest order, use your original receipt and
                  sign in with the email it was sent to. Linking replaces access
                  from the guest browser.
                </p>
                <form action={requestProof} className="grid gap-4 max-w-sm">
                  <label>
                    Store link name (after tcgmart.app/)
                    <input
                      className={field}
                      name="store"
                      required
                      maxLength={40}
                    />
                  </label>
                  <label>
                    Receipt number
                    <input
                      name="receipt"
                      className={field}
                      required
                      maxLength={80}
                    />
                  </label>
                  <button className={lineButton}>Send linking code</button>
                </form>
                {q.link && (
                  <p role="status" className="my-3">
                    {q.link === "done"
                      ? "Order linked."
                      : q.link === "sent"
                        ? "If the receipt matches your account, check your email for a code."
                        : q.link === "limited"
                          ? "Too many attempts. Try again later."
                          : "Invalid, already used or expired code."}
                  </p>
                )}
                <form action={linkOrder} className="grid gap-4 mt-4 max-w-sm">
                  <label>
                    Linking code
                    <input name="code" required className={field} />
                  </label>
                  <button className={lineButton}>Link order</button>
                </form>
              </details>
            </>
          )}
          {orders.slice(0, 40).map((o) => (
            <section key={o.id} className={panel}>
              <Link
                href={"/" + o.slug + "/request/" + o.id}
                className="inline-flex items-center gap-2 font-bold hover:underline"
              >
                <ReceiptText
                  aria-hidden
                  size={18}
                  className="shrink-0 text-brand-text"
                />
                {o.original ?? o.name} · {o.receipt ?? o.code}
              </Link>
              <p>
                {o.date.toISOString().slice(0, 10)} ·{" "}
                {o.voided ? "Voided" : o.status}{" "}
                {o.total && " · USD " + o.total}
              </p>
              <p>{o.items}</p>
            </section>
          ))}
          {rows.slice(0, 40).map((r) => (
            <AuctionRow key={r.id} lot={r} />
          ))}
          {tab !== "orders" && rows.some((r) => !r.result) && (
            <RefreshAt inMs={null} everyMs={15000} />
          )}
          {!orders.length && !rows.length ? (
            <EmptyActivity tab={tab} />
          ) : (
            <Link
              className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-semibold text-brand-text hover:underline"
              href="/#auctions"
            >
              Explore auctions
              <ArrowRight aria-hidden size={16} />
            </Link>
          )}
          {(page > 0 || more) && (
            <nav
              aria-label="Pages"
              className="flex items-center justify-between"
            >
              {page > 0 && (
                <Link
                  className={lineButton}
                  href={"/account?tab=" + tab + "&page=" + (page - 1)}
                >
                  <ChevronLeft aria-hidden size={16} />
                  Previous
                </Link>
              )}
              {more && (
                <Link
                  className={lineButton + " ml-auto"}
                  href={"/account?tab=" + tab + "&page=" + (page + 1)}
                >
                  Next
                  <ChevronRight aria-hidden size={16} />
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </AccountShell>
  );
}
