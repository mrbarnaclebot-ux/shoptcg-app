import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SortMenu } from "@/components/sort-menu";
import { RefreshAt } from "@/components/refresh-at";
import { lineButton } from "@/components/ticket-button";
import { getDb } from "@/db";
import { lots } from "@/lib/auctions";
import { AuctionCards } from "@/components/auction-cards";
import { storeEvent } from "@/lib/claim-events";
import { PAGE_ROWS } from "@/lib/listings";
import { modeCopy } from "@/lib/selling-mode";
import {
  countPublicStock,
  listPublicStock,
  storeSummary,
  type PublicFilter,
  type PublicStore,
} from "@/lib/storefront";
import { Browse } from "./browse";
import { Controls, StoreSort } from "./controls";
import { ListBar, RestoreListing } from "./list-island";
import { filterHref, parseFilter } from "./params";
import { SentStub } from "./sent-stub";
import { storeOr404 } from "./store-lookup";
import { NotVending, StoreFooter, StoreHeader } from "./store-header";
import { Tile, TileSkeleton } from "./tile";
import { VisitorCount } from "./visitor-count";
import { TimeZoneCookie } from "../dashboard/time-zone-cookie";

// The store lookup runs before any Suspense boundary so an unknown slug is a
// real 404 (streaming would have committed a 200). That blocks the shell on
// one indexed query, which this opts out of instant-navigation validation for.
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/[slug]">): Promise<Metadata> {
  const store = await storeOr404((await params).slug);
  const description = `Pokemon cards from ${store.name}: prices next to market, stock and price history.`;
  // The banner reads best in a link preview; the profile image is next best.
  const image = store.bannerUrl ?? store.avatarUrl;
  return {
    alternates: { canonical: "/" + store.slug },
    title: store.name,
    description,
    openGraph: {
      title: store.name,
      description,
      // Data URLs (local and e2e uploads) mean nothing to another site.
      ...(image?.startsWith("https://") && {
        images: [{ url: image, alt: store.name }],
      }),
    },
    // Nothing to index while not vending, and no stale prices in search results.
    ...(store.state === "off" && { robots: { index: false } }),
  };
}

export default async function StorePage({
  params,
  searchParams,
}: PageProps<"/[slug]">) {
  const store = await storeOr404((await params).slug);
  if (store.state === "off") return <NotVending store={store} />;
  const f = parseFilter(await searchParams);
  const lotPage = f.lotPage ?? 1;
  const limit = f.view === "auctions" ? 20 : 4;
  const [summary, event, auctions] = await Promise.all([
    storeSummary(getDb(), store.id),
    storeEvent(getDb(), store.id),
    lots(getDb(), {
      storeId: store.id,
      listingId: f.item,
      stock: f,
      limit,
      offset: (lotPage - 1) * limit,
      sort: f.lotSort,
    }),
  ]);
  return (
    <main
      id="main"
      tabIndex={-1}
      className="shop-catalog mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 md:px-6 lg:px-8"
    >
      <StoreHeader
        store={store}
        {...summary}
        visitors={
          <Suspense fallback={null}>
            <VisitorCount storeId={store.id} />
          </Suspense>
        }
      />
      {/* "Visitors today" is the viewer's day from their next load on; no
          refresh, which would cut off a buyer's first tap. */}
      <TimeZoneCookie refresh={false} />
      {/* A closed page polls so a reopening shows within a minute; an open one waits for its timer. */}
      <RefreshAt
        inMs={store.changesInMs}
        everyMs={store.isOpen ? undefined : 60_000}
      />
      {store.promotionPct && (
        <p className="promo-strip mb-3 flex flex-wrap items-center gap-x-2 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm font-bold text-brand-text">
          <span>{store.promotionPct}% off available retail stock</span>
          <span className="text-xs font-medium text-text">
            Discount included
          </span>
        </p>
      )}
      <SentStub
        slug={store.slug}
        word={modeCopy(store.sellingMode).sentWord}
        className="-mx-4 mb-3 md:mx-0"
      />
      {!store.isOpen && (
        <p className="-mx-4 mb-3 bg-surface-2 px-4 py-3 text-sm md:mx-0">
          <span className="font-semibold">Browsing only.</span> {store.name}{" "}
          isn&apos;t taking requests right now
          {store.resumesInMin !== null
            ? `. Back in about ${store.resumesInMin} min.`
            : "."}
        </p>
      )}
      {event && (
        <Link
          href={`/${store.slug}/claim/${event.id}`}
          className="paper -mx-4 mb-3 flex items-center justify-between gap-3 px-4 py-3 md:mx-0"
        >
          <span>
            <span className="block text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {event.status === "scheduled"
                ? "Claim event soon"
                : "Claim event live"}
            </span>
            <span className="font-bold">{event.title}</span>
          </span>
          <span className="shrink-0 font-semibold underline decoration-brand decoration-[1.5px] underline-offset-[5px]">
            {event.status === "scheduled" ? "Join now" : "Claim now"}
          </span>
        </Link>
      )}
      <Browse>
        {(auctions.length > 0 ||
          f.view ||
          f.q ||
          f.type ||
          f.langs?.length ||
          lotPage > 1) && (
          <nav
            aria-label="Browse store"
            className="flex gap-5 text-sm font-semibold mb-3 border-b border-border"
          >
            {(
              [
                ["All items", undefined],
                ["For sale", "sale"],
                ["Auctions", "auctions"],
              ] as const
            ).map(([label, view]) => (
              <Link
                key={label}
                scroll={false}
                aria-current={view === f.view ? "page" : undefined}
                href={filterHref(store.slug, {
                  ...f,
                  view,
                  item: undefined,
                  page: undefined,
                  lotPage: undefined,
                })}
                className="inline-flex min-h-11 items-center gap-1.5 border-b-2 border-transparent text-muted-foreground aria-[current=page]:border-brand aria-[current=page]:text-text hover:text-brand-text"
              >
                {label}
                {view === "auctions" && auctions.length > 0 && (
                  <span className="text-brand-text tabular-nums">
                    {auctions[0].total}
                  </span>
                )}
              </Link>
            ))}
          </nav>
        )}
        <Controls slug={store.slug} f={f} />
        {f.view !== "sale" &&
          (auctions.length > 0 || f.view === "auctions" || lotPage > 1) && (
            <StoreAuctions
              slug={store.slug}
              f={f}
              rows={auctions}
              limit={limit}
            />
          )}
        {/* No view transition on a filter change: a page holds up to 1,000
            tiles, each named for the item-page morph, and pairing them all
            stalled the swap. Browse dims the old grid and it settles back. */}
        <Suspense fallback={<GridSkeleton />}>
          {f.view !== "auctions" && (
            <Grid store={store} f={f} hasLots={!!auctions.length && !f.view} />
          )}
        </Suspense>
      </Browse>
      {/* Clear of the fixed cart bar, which grows by the home-bar inset. */}
      <StoreFooter
        store={store}
        className="pb-[calc(8rem+env(safe-area-inset-bottom))]"
      />
      {store.isOpen && (
        <ListBar
          slug={store.slug}
          currency={store.secondCurrency}
          rate={store.fxRate}
        />
      )}
      <RestoreListing />
    </main>
  );
}

const GRID =
  "grid grid-cols-2 max-[340px]:grid-cols-1 gap-x-3 gap-y-7 md:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] lg:gap-x-5";

function GridSkeleton() {
  return (
    <div className={`${GRID} mt-12`}>
      {Array.from({ length: 6 }, (_, i) => (
        <TileSkeleton key={i} />
      ))}
    </div>
  );
}

async function Grid({
  store,
  f,
  hasLots,
}: {
  store: PublicStore;
  f: PublicFilter;
  hasLots: boolean;
}) {
  const items = await listPublicStock(getDb(), store, f);
  const page = f.page ?? 1;
  // Only a full page needs counting; a short one is the last.
  const total =
    items.length < PAGE_ROWS
      ? (page - 1) * PAGE_ROWS + items.length
      : await countPublicStock(getDb(), store, f);
  const filtered = Boolean(f.type || f.langs?.length || f.q || f.page);
  if (!items.length && hasLots) return null;
  if (!items.length) return <Empty store={store} f={f} filtered={filtered} />;
  return (
    <section aria-label="Stock" data-browse-grid>
      {hasLots && (
        <h2 className="font-display text-3xl font-black">For sale</h2>
      )}
      <div className="flex items-center justify-between py-2 text-sm text-muted-foreground">
        <p>
          <span className="num font-semibold text-text">
            {total.toLocaleString("en-US")}
          </span>{" "}
          {total === 1 ? "item" : "items"}
        </p>
        <StoreSort slug={store.slug} f={f} />
      </div>
      <div className={GRID}>
        {items.map((it, i) => (
          <Tile
            key={it.id}
            it={it}
            slug={store.slug}
            currency={store.secondCurrency}
            rate={store.fxRate}
            canAdd={store.isOpen}
            askPrice={modeCopy(store.sellingMode).askPrice}
            // Prioritize the two leading scans. Let the browser fetch the rest as they enter view.
            eager={i < 2}
            index={i}
          />
        ))}
      </div>
      <Pages slug={store.slug} f={f} total={total} />
      {store.secondCurrency && store.fxRate !== null && (
        <p className="mt-10 text-xs text-muted-foreground">
          {store.secondCurrency} shown at the seller&apos;s rate: 1 USD ={" "}
          {store.fxRate} {store.secondCurrency}.{" "}
          {modeCopy(store.sellingMode).payNote}
        </p>
      )}
    </section>
  );
}

/** Previous and Next past PAGE_ROWS, kept in the URL with the filters, as on Inventory. */
function Pages(props: { slug: string; f: PublicFilter; total: number }) {
  const { f, total } = props;
  const page = f.page ?? 1;
  if (total <= PAGE_ROWS && page === 1) return null;
  const n = (v: number) => v.toLocaleString("en-US");
  const to = (p: number) => filterHref(props.slug, { ...f, page: p });
  return (
    // data-plain: Browse leaves these as ordinary links (see browse.tsx).
    <nav
      aria-label="Pages"
      data-plain
      className="mt-10 flex flex-wrap items-center gap-3"
    >
      <p className="num mr-auto text-muted-foreground">
        {n((page - 1) * PAGE_ROWS + 1)} to{" "}
        {n(Math.min(total, page * PAGE_ROWS))} of {n(total)}
      </p>
      {page > 1 && (
        <Link href={to(page - 1)} className={lineButton}>
          Previous
        </Link>
      )}
      {page * PAGE_ROWS < total && (
        <Link href={to(page + 1)} className={lineButton}>
          Next
        </Link>
      )}
    </nav>
  );
}

function Empty(props: {
  store: PublicStore;
  f: PublicFilter;
  filtered: boolean;
}) {
  if (!props.filtered)
    return (
      <p className="py-16 text-lg">
        {modeCopy(props.store.sellingMode).noStock}
      </p>
    );
  return (
    <div className="flex flex-col items-start gap-3 py-16">
      <p className="text-lg font-semibold">
        {props.f.q
          ? `No matches for "${props.f.q}".`
          : "Nothing matches these filters."}
      </p>
      <p className="text-muted-foreground">
        Try the card number, or clear filters.
      </p>
      <Link
        href={filterHref(props.store.slug, { sort: props.f.sort })}
        className={lineButton}
      >
        Clear filters
      </Link>
    </div>
  );
}
function StoreAuctions({
  slug,
  f,
  rows,
  limit,
}: {
  slug: string;
  f: PublicFilter;
  rows: Awaited<ReturnType<typeof lots>>;
  limit: number;
}) {
  const page = f.lotPage ?? 1;
  const total = rows[0]?.total ?? 0;
  const to = (lotPage: number) =>
    filterHref(slug, { ...f, view: "auctions", page: undefined, lotPage });
  const sorts = [
    ["Ending soonest", undefined],
    ["Most bids", "count"],
    ["Newly listed", "new"],
    ["Lowest opening by currency", "opening"],
  ] as const;
  return (
    <section
      aria-label="Auction listings"
      data-browse-grid
      className="my-5 grid gap-4 border-b border-border pb-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-3xl font-black">Auctions</h2>
        {f.view === "auctions" && (
          <SortMenu
            options={sorts.map(([label, lotSort]) => ({
              label,
              href: filterHref(slug, { ...f, lotSort, lotPage: undefined }),
              on: f.lotSort === lotSort,
            }))}
          />
        )}
        {!f.view && total > limit && (
          <Link
            className="inline-flex min-h-11 items-center font-semibold text-brand-text"
            href={to(1)}
          >
            View all {total} auctions →
          </Link>
        )}
      </div>
      {f.item && (
        <Link
          href={filterHref(slug, { view: "auctions" })}
          className="underline"
        >
          Show all auction items
        </Link>
      )}
      {rows.length ? (
        <AuctionCards lots={rows} grid={GRID} />
      ) : (
        <p>
          No matching auctions.{" "}
          <Link
            className="underline"
            href={filterHref(slug, { view: "auctions" })}
          >
            Reset auction filters
          </Link>
        </p>
      )}
      {f.view === "auctions" && (page > 1 || total > limit) && (
        <nav
          aria-label="Auction pages"
          data-plain
          className="flex items-center gap-3"
        >
          {total > 0 && (
            <span className="mr-auto text-sm">
              {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of{" "}
              {total}
            </span>
          )}
          {page > 1 && (
            <Link className={lineButton} href={to(page - 1)}>
              Previous
            </Link>
          )}
          {page * limit < total && (
            <Link className={lineButton} href={to(page + 1)}>
              Next
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
