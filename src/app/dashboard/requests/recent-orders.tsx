import Link from "next/link";
import { ChevronRight, History, Search } from "lucide-react";
import { getDb } from "@/db";
import { recentOrders } from "@/lib/request-reads";
import { usd } from "@/lib/format";
import { LocalTime } from "@/components/local-time";
import { lineButton } from "@/components/ticket-button";

export async function RecentOrders({
  storeId,
  filters,
  online,
}: {
  storeId: string;
  filters: Record<string, string | string[] | undefined>;
  online: boolean;
}) {
  const query =
    typeof filters.find === "string" ? filters.find.trim().slice(0, 80) : "";
  const page = Math.max(0, Math.min(100000, Number(filters.history) | 0));
  const limit = 5;
  const rows = await recentOrders(getDb(), storeId, query, page, limit);
  if (!online && !rows.length && !query && !page) return null;
  const link = (p: number) =>
    "/dashboard?history=" +
    p +
    "&find=" +
    encodeURIComponent(query) +
    "#recent";
  return (
    <section
      id="recent"
      className="mt-4 grid min-w-0 gap-3 border-t border-border pt-5"
      aria-label="Recent orders"
    >
      <h2 className="inline-flex items-center gap-2 text-xl font-bold">
        <History size={21} aria-hidden />
        Recent orders
      </h2>
      {filters.released === "1" && (
        <p role="status">Order marked unclaimed. Reservation released.</p>
      )}
      <form action="/dashboard#recent" className="flex min-w-0 gap-2">
        <input
          type="search"
          name="find"
          className="min-w-0 flex-1 border border-border-strong bg-bg px-3"
          defaultValue={query}
          key={query}
          maxLength={80}
          aria-label="Find order by buyer or code"
          placeholder="Buyer or order code"
        />
        <button aria-label="Search orders" className={lineButton}>
          <Search aria-hidden size={18} />
        </button>
      </form>
      {query && (
        <Link
          href="/dashboard#recent"
          className="inline-flex min-h-11 items-center underline"
        >
          Clear search
        </Link>
      )}
      {!rows.length && (
        <p className="text-muted-foreground">
          {query
            ? "No matching orders."
            : "No completed or released orders yet."}
        </p>
      )}
      <ul className="divide-y divide-border">
        {rows.slice(0, limit).map((r) => (
          <li key={r.id}>
            <Link
              className="flex min-h-16 flex-wrap items-center gap-2 py-3 hover:text-brand-text"
              href={"/dashboard/requests/" + r.id}
            >
              <span className="grid min-w-0 flex-1 gap-1 [overflow-wrap:anywhere]">
                <strong>
                  {r.buyerName ?? "Buyer"} · {r.code}
                </strong>
                <span className="text-sm text-muted-foreground">
                  <LocalTime value={r.createdAt} />
                </span>
              </span>
              <span className="text-right text-sm font-semibold capitalize tabular-nums">
                {r.voided
                  ? "Voided"
                  : r.paid
                    ? "Paid · " + usd(Number(r.paid))
                    : r.status === "pending"
                      ? r.acceptedAt
                        ? "Awaiting payment"
                        : "New"
                      : r.status}
              </span>
              <ChevronRight aria-hidden size={17} />
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-between gap-2">
        {page > 0 && (
          <Link className={lineButton} href={link(page - 1)}>
            Newer orders
          </Link>
        )}
        {rows.length > limit && (
          <Link className={lineButton} href={link(page + 1)}>
            Older orders
          </Link>
        )}
      </div>
    </section>
  );
}
