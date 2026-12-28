import { Suspense } from "react";
import Link from "next/link";
import { effectiveStatus, waitingCount, linesFor } from "@/lib/request-reads";
import { LocalTime } from "@/components/local-time";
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
import { AuctionInbox, AlertSettings } from "./auction-inbox";
import { RefreshAt } from "@/components/refresh-at";
import { AccountShell, sections, type Tab } from "./navigation";
import { VendorApplication } from "./vendor-application";
import { AuctionRow, EmptyActivity } from "./activity";
import { getProfile, legacyOption } from "@/lib/collector-profile";
import { ProfileForm } from "./profile/profile-form";
import { getDb } from "@/db";
import { request, sale, saleVoid, store } from "@/db/schema";
import { lineButton } from "@/components/ticket-button";

import {
  ChangeEmail,
  DeleteAccount,
} from "../dashboard/settings/account-forms";
import { ChangePassword } from "../dashboard/settings/change-password";
import { withdraw, requestProof, linkOrder } from "./actions";

export const metadata = {
  title: "My account",
  alternates: { canonical: "/account" },
  robots: { index: false },
};
type Props = PageProps<"/account">;
export default function AccountPage(props: Props) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-5xl px-5 py-12">
          <h1 className="font-display text-4xl font-black">My account</h1>
          <p role="status" className="my-4">
            Opening your account…
          </p>
          <div className="skeleton h-48 rounded-xl" aria-hidden />
        </main>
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
  const [profile, grant, last, [shop]] = await Promise.all([
    getProfile(db, u.id),
    access(db, u.id),
    latestApplication(db, u.id),
    db
      .select({
        id: store.id,
        sellingMode: store.sellingMode,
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
  const canApply = !reviewed || !(grant.vendor || grant.auctioneer);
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
            status: effectiveStatus,
            expiresAt: request.expiresAt,
            accepted: request.acceptedAt,
            online: request.onlineOrder,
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
  const lines = await linesFor(
    db,
    orders.filter((o) => !o.items).map((o) => o.id),
  );
  const more = rows.length > 40 || orders.length > 40;
  return (
    <AccountShell
      tab={tab}
      profile={profile}
      email={u.email}
      admin={isAdminEmail(u.email)}
      grant={grant}
      shop={
        grant?.vendor && shop
          ? { ...shop, waiting: await waitingCount(db, shop.id) }
          : undefined
      }
      pending={!!last && !last.decision}
    >
      {tab === "bids" && !profile && (
        <Link
          href="/account/profile?next=%2Faccount%3Ftab%3Dbids"
          className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-brand/10 px-4 py-3 font-semibold text-brand-text"
        >
          Complete your profile to bid <ArrowRight aria-hidden size={18} />
        </Link>
      )}
      {(tab === "bids" || tab === "watchlist") && <AuctionInbox uid={u.id} />}
      {tab === "apply" ? (
        <>
          <h2 className="font-display text-3xl font-black">Vendor access</h2>
          {(reviewed || shop?.suspendedAt) && (
            <div className={panel}>
              <h3 className="font-semibold">
                {shop?.name ?? "Your vendor account"}
              </h3>
              <p className={shop?.suspendedAt ? "text-danger" : "text-success"}>
                {shop?.suspendedAt ? "Store suspended" : "Verified vendor"}
              </p>
              {!shop?.suspendedAt && (
                <p className="text-sm text-muted-foreground">
                  Your access includes store sales and auctions.
                </p>
              )}
            </div>
          )}
          {last && last.decision !== "approved" && (
            <div className={panel}>
              <strong>
                {last.decision
                  ? {
                      declined: "Declined",
                      changes: "Changes requested",
                      withdrawn: "Withdrawn",
                    }[last.decision]
                  : "Pending review"}
              </strong>
              {last.feedback && <p>{last.feedback}</p>}
              {!last.decision && (
                <form action={withdraw}>
                  <input type="hidden" name="id" value={last.id} />
                  <button className="underline min-h-11">
                    Withdraw application
                  </button>
                </form>
              )}
            </div>
          )}
          {canApply && !shop?.suspendedAt && (!last || last.decision) && (
            <VendorApplication field={field} panel={panel} />
          )}
        </>
      ) : tab === "settings" ? (
        <>
          <h2 className="font-display text-3xl font-black">Account settings</h2>
          <ProfileForm
            key={profile?.username ?? "new"}
            profile={profile}
            legacy={profile ? null : await legacyOption(db, u)}
          />
          <AlertSettings uid={u.id} />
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
                <Link href="/welcome?from=account" className={lineButton}>
                  Set password
                </Link>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          {orders.length > 0 && (
            <h2 className="text-xl font-bold">My purchases</h2>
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
                {o.original ?? o.name} · {o.receipt ?? o.code}{" "}
                <span className="text-brand-text underline">View order</span>
              </Link>
              <p>
                <LocalTime value={o.date} dateOnly /> ·{" "}
                {o.voided
                  ? "Voided"
                  : o.status === "confirmed"
                    ? "Paid"
                    : o.status === "pending" && o.online
                      ? o.accepted
                        ? "Awaiting payment"
                        : "Awaiting store review"
                      : o.status}{" "}
                {o.total && (
                  <span className="tabular-nums"> · USD {o.total}</span>
                )}
              </p>
              <p>
                {o.online && o.status === "pending" && o.expiresAt && (
                  <strong className="block">
                    Payment due <LocalTime value={o.expiresAt} />
                  </strong>
                )}
                {o.items ??
                  lines
                    .get(o.id)
                    ?.map((l) => l.qty + " × " + l.name)
                    .join(", ")}
              </p>
            </section>
          ))}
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
          {tab === "orders" && rows.length > 0 && (
            <h2 className="text-xl font-bold">Auction wins</h2>
          )}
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
              href={tab === "orders" ? "/" : "/#auctions"}
            >
              {tab === "orders" ? "Browse marketplace" : "Explore auctions"}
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
