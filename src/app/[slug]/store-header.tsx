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
    <header>
      {store.bannerUrl && (
        <div
          className={cn(
            "relative -mx-4 aspect-[3/1] overflow-hidden bg-surface md:mx-0 md:mt-6 lg:aspect-[4/1]",
            store.state === "off" && "grayscale",
          )}
        >
          {/* Banners are stored 3:1, so the wider desktop frame shows the whole
              banner and lets a blurred copy of it fill the sides. Already 1500 x
              500 WebP, so no optimiser pass. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={store.bannerUrl}
            alt=""
            width={1500}
            height={500}
            aria-hidden
            className="absolute inset-0 hidden size-full scale-125 object-cover opacity-70 blur-3xl lg:block"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={store.bannerUrl}
            alt=""
            width={1500}
            height={500}
            fetchPriority="high"
            // At 4:1 the 3:1 banner spans the middle 75%: its edges feather
            // into the blurred copy instead of meeting it in a seam.
            className="relative size-full object-cover lg:object-contain lg:[mask-image:linear-gradient(to_right,transparent_12.5%,#000_21%,#000_79%,transparent_87.5%)]"
          />
          {/* Fades into the page, so the profile picture sits on one surface. */}
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-bg to-transparent"
          />
          <div className="absolute top-3 right-3 flex flex-wrap justify-end gap-2 md:top-4 md:right-4">
            {props.visitors}
            <OpenSign store={store} />
          </div>
        </div>
      )}
      <StoreTitle {...props} />
    </header>
  );
}

function StoreTitle(props: {
  store: PublicStore;
  items?: number;
  fresh?: number;
  updatedOn?: string | null;
  visitors?: React.ReactNode;
}) {
  const { store } = props;
  const banner = Boolean(store.bannerUrl);
  const table = store.tableLabel && modeCopy(store.sellingMode).showTable;
  return (
    <div
      className={cn(
        "grid items-end gap-x-4 gap-y-3 pb-5",
        store.avatarUrl
          ? "grid-cols-[auto_minmax(0,1fr)_auto]"
          : "grid-cols-[minmax(0,1fr)_auto]",
        banner ? "pt-0" : "pt-6 md:pt-10",
      )}
    >
      {store.avatarUrl && (
        // Square and level, cut out of the banner by a ring of page colour.
        // Stored at 400 px already, so no optimiser pass.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={store.avatarUrl}
          alt=""
          width={400}
          height={400}
          className={cn(
            "relative z-[1] size-20 border-[3px] border-bg bg-surface object-cover shadow-[0_10px_30px_-10px_oklch(0_0_0/0.7)] lg:size-28",
            banner && "-mt-10 lg:-mt-14",
          )}
        />
      )}
      <h1 className="pb-1 font-display text-3xl font-black text-balance md:text-5xl lg:text-[4rem]">
        {store.name}
      </h1>
      {table && <TableNumber label="Table" value={store.tableLabel!} />}
      <p className="col-span-full flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm leading-snug text-muted-foreground">
        {/* With a banner the sign hangs on it; without one it leads this line. */}
        {!banner && <OpenSign store={store} className="mr-1" />}
        {!banner && props.visitors}
        {store.verified && <VerifiedStore />}
        {props.items !== undefined && (
          <span>
            <span className="num font-semibold text-text">{props.items}</span>{" "}
            {props.items === 1 ? "item" : "items"}
          </span>
        )}
        {!!props.fresh && (
          <>
            <span aria-hidden>·</span>
            <Link
              href={`/${store.slug}?sort=new`}
              scroll={false}
              className="inline-flex items-center min-h-11 font-semibold text-brand-text underline decoration-brand/50 underline-offset-4 hover:decoration-brand"
            >
              <span className="num">{props.fresh}</span> new this week
            </Link>
          </>
        )}
        {props.updatedOn && (
          <>
            <span aria-hidden>·</span>
            <span>Prices updated {shortDate(props.updatedOn)}</span>
          </>
        )}
        {/* The converted prices are ≈: say at which rate. */}
        {props.items !== undefined && store.secondCurrency && store.fxRate && (
          <>
            <span aria-hidden>·</span>
            <span>
              <span className="num">
                {store.secondCurrency} {store.fxRate.toLocaleString("en-US")}
              </span>{" "}
              to US$1
            </span>
          </>
        )}
      </p>
    </div>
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
