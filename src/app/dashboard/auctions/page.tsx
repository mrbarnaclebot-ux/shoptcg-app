import { Suspense } from "react";
import Link from "next/link";
import { getDb } from "@/db";
import { requireStore } from "@/lib/session";
import { access } from "@/lib/access";
import { lots, winnerContact } from "@/lib/auctions";
import { listStock, MAX_ACTIVE_LISTINGS } from "@/lib/listings";
import { price, currencies } from "@/lib/bid-money";
import { lineButton } from "@/components/ticket-button";
import { create, resolve } from "./actions";
type Props = PageProps<"/dashboard/auctions">;
export default function Auctions(props: Props) {
  return (
    <main className="w-full max-w-3xl mx-auto px-5 py-8 grid gap-6">
      <Link href="/dashboard">← Dashboard</Link>
      <h1 className="font-display text-5xl font-black">Auctions</h1>
      <Suspense fallback={<p>Checking inventory…</p>}>
        <Manager {...props} />
      </Suspense>
    </main>
  );
}
const field = "block w-full rounded-lg p-3 border mt-2 bg-surface";
async function Manager({ searchParams }: Props) {
  const { user, store } = await requireStore(),
    db = getDb();
  if (!(await access(db, user.id))?.auctioneer)
    return (
      <Link href="/account?tab=apply" className={lineButton}>
        Request auctioneer verification
      </Link>
    );
  const { error, published, page } = await searchParams;
  const offset = Math.max(0, Math.min(10000, Number(page) | 0)) * 40;
  const inventory = (
    await listStock(db, store.id, { inStock: true, limit: MAX_ACTIVE_LISTINGS })
  ).filter((item) => item.qty === 1 && !item.inEvent);
  const auctions = await lots(db, { owner: user.id, viewer: user.id, offset });
  return (
    <>
      {typeof error === "string" && <p role="alert">{error.slice(0, 100)}</p>}
      {published && (
        <p role="status">
          Auction published. Open the auction to share its link.
        </p>
      )}
      {store.suspendedAt ? (
        <p>Store suspended</p>
      ) : store.sellingMode !== "online" || store.state !== "open" ? (
        <p>Open your store in online mode before publishing.</p>
      ) : !inventory.length ? (
        <Link href="/dashboard/inventory" className={lineButton}>
          Add a single-copy item to your inventory
        </Link>
      ) : (
        <form action={create} className="grid gap-4 bg-surface p-5 rounded-xl">
          <h2 className="text-2xl font-bold">New auction</h2>
          <label>
            Item
            <select required className={field} name="listingId" defaultValue="">
              <option value="" disabled>
                Select a single-copy item
              </option>
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {[i.name, i.setName, i.number, i.condition, i.grade]
                    .filter(Boolean)
                    .join(" · ")}
                </option>
              ))}
            </select>
          </label>
          <label>
            Currency
            <select required name="currency" defaultValue="" className={field}>
              <option value="" disabled>
                Choose local currency
              </option>
              {Object.keys(currencies).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Starting bid
              <input
                className={field}
                name="opening"
                inputMode="decimal"
                required
              />
            </label>
            <label>
              Minimum increase
              <input
                className={field}
                name="increment"
                inputMode="decimal"
                required
              />
            </label>
            <label>
              Start in minutes
              <input
                type="number"
                min="0"
                max="10080"
                className={field}
                name="delay"
                defaultValue="0"
                required
              />
            </label>
            <label>
              Duration in minutes
              <input
                type="number"
                min="1"
                max="10080"
                className={field}
                name="minutes"
                defaultValue="60"
                required
              />
            </label>
          </div>
          <p>
            Publishing locks the currency and reserves the item. You can cancel
            until the first bid. Late bids restore 30 seconds, up to five extra
            minutes. Arrange handoff within 24 hours of a win.
          </p>
          <label>
            <input type="checkbox" required /> I checked the item, currency and
            amounts.
          </label>
          <button className={lineButton}>Publish auction</button>
        </form>
      )}
      {auctions.map(async (a) => {
        const contact =
          a.phase === "won" && !a.resolution
            ? await winnerContact(db, user.id, a.id)
            : null;
        return (
          <section key={a.id} className="grid gap-3 border-y py-5">
            <Link
              className="underline text-xl font-bold"
              href={"/account/auction/" + a.id}
            >
              {a.title} ↗
            </Link>
            <p>
              {a.resolution ?? a.phase} · {price(a, a.amount ?? a.opening)} ·{" "}
              {a.seq ?? 0} bids · {a.ends.toUTCString()}
            </p>
            {contact && (
              <p>
                Winner · {contact} · Arrange handoff by{" "}
                {a.deadline?.toUTCString()} · {a.reference}
              </p>
            )}
            {((!a.result && !a.seq) || contact) && (
              <form action={resolve} className="grid gap-3">
                <input type="hidden" name="id" value={a.id} />
                {contact ? (
                  <>
                    <label>
                      Reason if releasing
                      <input className={field} name="reason" maxLength={300} />
                    </label>
                    <button
                      className={lineButton}
                      name="action"
                      value="released"
                    >
                      Release item
                    </button>
                    <button className={lineButton} name="action" value="handed">
                      Mark handed over
                    </button>
                  </>
                ) : (
                  <button name="action" value="cancel" className={lineButton}>
                    Cancel auction
                  </button>
                )}
              </form>
            )}
          </section>
        );
      })}
      {offset > 0 && <Link href={"?page=" + (offset / 40 - 1)}>Previous</Link>}
      {auctions.length === 40 && (
        <Link href={"?page=" + (offset / 40 + 1)}>Next</Link>
      )}
    </>
  );
}
