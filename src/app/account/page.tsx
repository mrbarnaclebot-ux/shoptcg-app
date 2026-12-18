import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, and, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/session";
import { access, latestApplication } from "@/lib/access";
import { hasPassword } from "@/lib/password";
import { isAdminEmail } from "@/lib/admin";
import { lots } from "@/lib/auctions";
import { price } from "@/lib/bid-money";
import { getDb } from "@/db";
import { request, sale, saleVoid, store } from "@/db/schema";
import { lineButton, TicketButton } from "@/components/ticket-button";
import { SignOut } from "../dashboard/settings/sign-out";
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
    <main className="mx-auto max-w-4xl w-full px-5 py-9">
      <Link href="/" className="font-bold">
        ← tcgmart.app
      </Link>
      <Suspense fallback={<p>Loading your account…</p>}>
        <Collector {...props} />
      </Suspense>
    </main>
  );
}
const tabs = {
  bids: "My bids",
  watchlist: "Watchlist",
  orders: "Orders",
  settings: "Settings",
  apply: "Request verification",
};
const field = "block border bg-surface rounded-lg mt-1 w-full p-3";
async function Collector({ searchParams }: Props) {
  const q = await searchParams;
  const tab =
    typeof q.tab === "string" && Object.hasOwn(tabs, q.tab)
      ? (q.tab as keyof typeof tabs)
      : "bids";
  const u = await getCurrentUser();
  if (!u) redirect("/join?next=" + encodeURIComponent("/account?tab=" + tab));
  const db = getDb(),
    grant = await access(db, u.id);
  const page = Math.max(0, Math.min(10000, Number(q.page) | 0));
  const rows =
    tab === "apply" || tab === "settings"
      ? []
      : await lots(db, { viewer: u.id, tab, offset: 40 * page });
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
          .limit(40)
          .offset(page * 40)
      : [];
  const last = await latestApplication(db, u.id);
  return (
    <div className="grid gap-6 mt-6 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap justify-between gap-3 items-center">
        <h1 className="text-5xl font-display font-black">My account</h1>
        {grant && (
          <Link className={lineButton} href="/dashboard">
            Dashboard
          </Link>
        )}
        {isAdminEmail(u.email) && (
          <Link className={lineButton} href="/admin">
            Admin
          </Link>
        )}
      </div>
      <p>
        {u.email} · Collector {grant?.vendor && " · Store vendor"}
        {grant?.auctioneer && " · Auctioneer"}
      </p>
      <nav aria-label="Collector" className="flex gap-x-5 flex-wrap border-b">
        {Object.entries(tabs).map(([key, name]) => (
          <Link
            key={key}
            className={
              "py-3 font-bold " + (tab === key ? "text-brand border-b-2" : "")
            }
            aria-current={tab === key ? "page" : undefined}
            href={"/account?tab=" + key}
          >
            {name}
          </Link>
        ))}
      </nav>
      {tab === "apply" ? (
        <>
          <h2 className="font-display text-3xl font-black">
            Seller verification
          </h2>
          {q.wait && (
            <p role="alert">Wait 30 seconds before submitting again.</p>
          )}
          {q.invalid && (
            <p role="alert">Complete the application and accept the rules.</p>
          )}
          {last && (
            <div className="p-5 rounded-xl bg-surface">
              <strong>
                {last.name} · {last.role} · {last.decision ?? "Pending review"}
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
          {(!last || last.decision) && (
            <form className="grid gap-4 max-w-lg" action={apply}>
              <p>
                Store vendors sell at fixed prices and run claim events.
                Auctioneers publish timed auctions. We review your evidence
                privately before enabling either permission.
              </p>
              <label>
                Access
                <select name="role" className={field} defaultValue={last?.role}>
                  <option value="vendor">Store vendor</option>
                  <option value="auctioneer">Auctioneer</option>
                  <option value="both">Both</option>
                </select>
              </label>
              <label>
                Public store name
                <input
                  className={field}
                  required
                  name="name"
                  maxLength={80}
                  defaultValue={last?.name}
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
          <Link className="underline" href="/account?tab=apply">
            Request seller verification
          </Link>
          {(await hasPassword(db, u.id)) ? (
            <>
              <ChangePassword />
              <ChangeEmail />
              <DeleteAccount />
            </>
          ) : (
            <>
              <p>Set a password to manage your email or delete your account.</p>
              <Link href="/welcome" className={lineButton}>
                Set password
              </Link>
            </>
          )}
        </>
      ) : (
        <>
          {tab === "orders" && (
            <>
              <p>Orders placed while signed in and auction wins appear here.</p>
              <details open={!!q.link} className="border rounded-lg p-4">
                <summary className="font-bold cursor-pointer">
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
          {orders.map((o) => (
            <section key={o.id} className="bg-surface p-5 rounded-xl">
              <Link
                href={"/" + o.slug + "/request/" + o.id}
                className="underline font-bold"
              >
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
          {rows.map((r) => (
            <Link
              key={r.id}
              className="block bg-surface p-5 rounded-xl hover:underline"
              href={"/account/auction/" + r.id}
            >
              <strong>
                {r.title} · {price(r, r.amount ?? r.opening)}
              </strong>
              <p>
                {r.name} ·{" "}
                {r.phase === "cancelled"
                  ? "Cancelled"
                  : r.leading
                    ? r.phase === "won"
                      ? "You won"
                      : "Leading"
                    : r.played
                      ? "Outbid"
                      : r.phase}
                {r.resolution && " · " + r.resolution}
              </p>
            </Link>
          ))}
          {!orders.length && !rows.length && (
            <p>
              {tab === "watchlist"
                ? "Tap the heart on an auction to save it here."
                : tab === "bids"
                  ? "Your current and past bids will appear here."
                  : "No orders yet."}
            </p>
          )}
          {page > 0 && (
            <Link href={"/account?tab=" + tab + "&page=" + (page - 1)}>
              Previous
            </Link>
          )}
          {Math.max(rows.length, orders.length) === 40 && (
            <Link href={"/account?tab=" + tab + "&page=" + (page + 1)}>
              Next
            </Link>
          )}
          <Link className={lineButton} href="/#auctions">
            Explore auctions
          </Link>
        </>
      )}
      <SignOut className={lineButton} />
    </div>
  );
}
