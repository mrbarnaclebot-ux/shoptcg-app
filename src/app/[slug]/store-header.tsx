import { ChevronDown } from "lucide-react";
import { VerifiedStore } from "@/components/verified-store";
import { cn } from "cn";
import Link from "next/link";
import { RefreshAt } from "@/components/refresh-at";
import { TableNumber } from "@/components/table-number";
import { shortDate } from "@/lib/format";
import { modeCopy } from "@/lib/selling-mode";
import { waLink } from "@/lib/whatsapp";
import type { PublicStore } from "@/lib/storefront";

const STATUS = { open: "Open", paused: "Paused", off: "Not vending" } as const;

/** The QR sign still lands here, so it says who they are and where, just no stock. */
export function NotVending({ store }: { store: PublicStore }) {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 md:px-6 lg:px-8">
      <StoreHeader store={store} />
      <RefreshAt inMs={null} everyMs={60_000} />
      <p className="max-w-[32ch] py-12 text-lg text-balance">
        {store.name} isn&apos;t vending right now.{" "}
        {modeCopy(store.sellingMode).notVending}
      </p>
      <StoreFooter store={store} className="mt-auto pb-16" />
    </main>
  );
}

export function StoreHeader(props: {
  store: PublicStore;
  items?: number;
  /** In-stock items listed this week. */
  fresh?: number;
  updatedOn?: string | null;
  /** The visitor plate, set beside the open sign. */
  visitors?: React.ReactNode;
}) {
  const { store } = props;
  return (
    <header className="store-mast">
      <div className="flex items-center gap-3 sm:gap-5">
        {store.avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            width={400}
            height={400}
            src={store.avatarUrl}
            className="relative size-14 shrink-0 rounded-xl bg-surface object-cover ring-1 ring-white/10 md:size-20"
          />
        )}
        <div className="relative min-w-0 flex-1">
          {store.verified && <VerifiedStore />}
          <h1 className="font-display text-[2.125rem] font-black leading-none [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl">
            {store.name}
          </h1>
        </div>
        {store.bannerUrl && (!store.avatarUrl || props.items === undefined) && (
          // A banner stands in for the crest when a store has no separate icon.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={store.bannerUrl}
            width={1500}
            height={500}
            alt=""
            className="w-1/3 max-w-60 rounded-lg object-contain"
          />
        )}
        <OpenSign store={store} />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
        {store.tableLabel && modeCopy(store.sellingMode).showTable && (
          <TableNumber label="Table" value={store.tableLabel} />
        )}
        {props.items !== undefined && (
          <span>
            <b className="num text-text">{props.items}</b> retail{" "}
            {props.items === 1 ? "item" : "items"}
          </span>
        )}
        {!!props.fresh && (
          <Link
            href={`/${store.slug}?sort=new`}
            scroll={false}
            className="shop-action inline-flex min-h-11 items-center gap-1 font-semibold text-brand-text underline underline-offset-4"
          >
            <span className="num">{props.fresh}</span> new this week
          </Link>
        )}
        {props.items !== undefined && (
          <details className="group ml-auto open:w-full">
            <summary className="shop-action ml-auto flex w-fit min-h-11 cursor-pointer list-none items-center gap-1 font-semibold text-text">
              Store info{" "}
              <ChevronDown
                aria-hidden
                className="size-4 group-open:rotate-180"
              />
            </summary>
            <div className="store-info grid grid-cols-1 items-center gap-3 rounded-xl border border-border bg-surface p-4 md:grid-cols-2">
              {store.avatarUrl && store.bannerUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt=""
                  width={1500}
                  height={500}
                  className="w-full max-w-72 rounded-md md:row-span-3"
                  src={store.bannerUrl}
                />
              )}
              <span className="text-text">
                {store.sellingMode === "online"
                  ? "Online store"
                  : "In-person table"}
              </span>
              {props.updatedOn && (
                <span>Prices updated {shortDate(props.updatedOn)}</span>
              )}
              {store.secondCurrency && store.fxRate && (
                <span className="num">
                  Seller’s exchange rate · US$1 ≈ {store.secondCurrency}{" "}
                  {store.fxRate.toLocaleString("en-US")}
                </span>
              )}
              {props.visitors}
            </div>
          </details>
        )}
      </div>
    </header>
  );
}

/** The stall's sign: lit when open, flickering on once like a tube; dark otherwise. */
function OpenSign({
  store,
  className,
}: {
  store: PublicStore;
  className?: string;
}) {
  return (
    <span
      className={cn("open-sign", className)}
      data-lit={store.isOpen || undefined}
    >
      <span aria-hidden className="open-sign-dot" />
      {STATUS[store.state]}
    </span>
  );
}

function Status({ store }: { store: PublicStore }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold ${store.isOpen ? "text-success" : "text-text"}`}
    >
      <span aria-hidden className="size-[7px] rounded-full bg-current" />
      {STATUS[store.state]}
    </span>
  );
}

/** Whose item this is: a shared link lands cold on the item page. */
export function SellerLine({ store }: { store: PublicStore }) {
  const table = modeCopy(store.sellingMode).showTable && store.tableLabel;
  return (
    <p className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground lg:col-span-2">
      {store.avatarUrl && (
        // Stored at 400 px already, so no optimiser pass.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={store.avatarUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 bg-surface object-cover"
        />
      )}
      <span className="font-semibold break-words text-text">{store.name}</span>
      <Status store={store} />
      {table && (
        <span className="num font-semibold text-text">Table {table}</span>
      )}
    </p>
  );
}

/** The page's foot: whose prices these are, how to reach the seller, and whose site this is. */
export function StoreFooter(props: { store: PublicStore; className?: string }) {
  const { store } = props;
  const link =
    "inline-flex items-center min-h-11 underline decoration-border-strong underline-offset-4 hover:text-text hover:decoration-current";
  return (
    <footer
      className={cn("mt-16 border-t border-border pt-8", props.className)}
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-[56ch]">
          <p className="font-display text-xl font-extrabold break-words">
            {store.name}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Prices are this seller&apos;s asking prices. Market prices come from
            public sales data and update daily.
          </p>
        </div>
        <nav
          aria-label="Store links"
          className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold"
        >
          {store.whatsapp && (
            <a
              href={waLink(
                store.whatsapp,
                `Hi ${store.name}, I found your store on tcgmart.app.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={link}
            >
              Message on WhatsApp
            </a>
          )}
          <a href="#top" className={link}>
            Back to top
          </a>
          <Link href="/terms" className={link}>
            Terms
          </Link>
        </nav>
      </div>
      <p className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <span>
          A store on{" "}
          <Link
            href="/"
            className="inline-flex items-center min-h-11 font-display font-extrabold text-text"
          >
            tcgmart<span className="text-brand">.</span>app
          </Link>
        </span>
        <Link href="/" className={link}>
          Sell your cards here
        </Link>
      </p>
    </footer>
  );
}
