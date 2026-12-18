import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Compass,
  Gavel,
  Heart,
  LayoutDashboard,
  Package,
  Settings2,
  ShieldCheck,
  Store,
  type LucideIcon,
} from "lucide-react";
import { Wordmark } from "@/components/wordmark";
import { VerifiedStore } from "@/components/verified-store";
import type { access } from "@/lib/access";
import { SignOut } from "../dashboard/settings/sign-out";

export const sections = {
  bids: { label: "My bids", icon: Gavel },
  watchlist: { label: "Watchlist", icon: Heart },
  orders: { label: "Orders", icon: Package },
  settings: { label: "Settings", icon: Settings2 },
};
export type Tab = keyof typeof sections | "apply";

type Props = {
  tab: Tab;
  email: string;
  admin: boolean;
  grant: Awaited<ReturnType<typeof access>>;
  shop?: {
    name: string;
    slug: string;
    avatarUrl: string | null;
    suspendedAt: Date | null;
  };
  pending: boolean;
  children: ReactNode;
};

function Tool({
  href,
  icon: Icon,
  children,
  current = false,
}: {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
  current?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="group flex min-h-12 items-center gap-2.5 rounded-[9px] px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-white/5 hover:text-text aria-[current=page]:bg-brand/10 aria-[current=page]:text-brand-text"
    >
      <Icon aria-hidden size={18} />
      {children}
      <ChevronRight
        aria-hidden
        size={15}
        className="ml-auto hidden opacity-60 lg:block"
      />
    </Link>
  );
}

function SellerMenu({
  shop,
  grant,
  tab,
  pending,
}: Pick<Props, "shop" | "grant" | "tab" | "pending">) {
  const verified = grant?.reviewed && !shop?.suspendedAt;
  const label = pending
    ? "Review pending"
    : verified
      ? "Seller access"
      : "Request verification";
  return (
    <nav
      aria-label="Selling"
      className={
        "self-start rounded-[16px] border border-white/10 bg-surface p-2" +
        (!grant && tab !== "apply" ? " max-lg:order-last" : "")
      }
    >
      {shop ? (
        <Link
          href={"/" + shop.slug}
          className="group flex items-center gap-3 rounded-[10px] bg-linear-to-br from-brand/10 to-transparent p-3 transition-colors hover:bg-white/5"
        >
          {shop.avatarUrl ? (
            <Image
              src={shop.avatarUrl}
              unoptimized
              width={48}
              height={48}
              alt=""
              className="size-12 rounded-[12px] object-cover"
            />
          ) : (
            <span className="grid size-12 shrink-0 place-content-center rounded-[12px] bg-brand/10 text-brand-text">
              <Store aria-hidden size={23} />
            </span>
          )}
          <span className="grid min-w-0 gap-0.5">
            <strong className="leading-tight">{shop.name}</strong>
            {shop.suspendedAt ? (
              <span className="text-xs text-danger">Store suspended</span>
            ) : verified ? (
              <VerifiedStore />
            ) : (
              <span className="text-xs text-muted-foreground">
                View storefront
              </span>
            )}
          </span>
          <ArrowUpRight
            aria-hidden
            size={17}
            className="ml-auto shrink-0 text-muted-foreground group-hover:text-brand-text"
          />
        </Link>
      ) : (
        <p className="px-3 pt-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
          Selling
        </p>
      )}
      <div
        className={
          shop && grant && !grant.auctioneer && verified && !pending
            ? "mt-1 grid grid-cols-3 lg:grid-cols-1 max-lg:[&>a]:flex-col max-lg:[&>a]:gap-1 max-lg:[&>a]:px-0 max-lg:[&>a]:pt-2 max-lg:[&>a]:text-[clamp(0.7rem,3.3vw,0.875rem)]"
            : "mt-1 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] lg:grid-cols-1"
        }
      >
        {grant && (
          <Tool href="/dashboard" icon={LayoutDashboard}>
            {shop ? "Dashboard" : "Set up store"}
          </Tool>
        )}
        {shop && (
          <Tool href="/dashboard/inventory" icon={Boxes}>
            Inventory
          </Tool>
        )}
        {shop && grant?.auctioneer && (
          <Tool href="/dashboard/auctions" icon={Gavel}>
            My auctions
          </Tool>
        )}
        <Tool
          href="/account?tab=apply"
          icon={pending ? Clock3 : BadgeCheck}
          current={tab === "apply"}
        >
          {label}
        </Tool>
      </div>
    </nav>
  );
}

export function AccountShell({
  tab,
  email,
  admin,
  shop,
  grant,
  pending,
  children,
}: Props) {
  return (
    <>
      <header className="border-b border-white/10">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center gap-2 px-4 sm:gap-7 sm:px-8">
          <Wordmark />
          <Link
            href="/#auctions"
            className="ml-auto inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:text-brand-text"
          >
            <Compass aria-hidden size={17} className="hidden sm:block" />
            Auctions
          </Link>
          <SignOut
            compact
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-text"
          />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8 [overflow-wrap:anywhere]">
        <div className="flex items-center gap-3 py-6 sm:gap-5 sm:py-10">
          <div className="hidden size-16 shrink-0 place-content-center rounded-full border border-brand/25 bg-brand/10 text-brand-text sm:grid">
            <CircleUserRound aria-hidden size={34} strokeWidth={1.5} />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-[2.5rem] leading-none font-black sm:text-5xl">
              My account
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{email}</p>
          </div>
          {admin && (
            <Link
              href="/admin"
              className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[10px] border border-white/15 px-3 text-sm font-semibold hover:bg-surface"
            >
              <ShieldCheck aria-hidden size={18} className="text-brand-text" />
              Admin
              <ArrowUpRight
                aria-hidden
                size={15}
                className="hidden sm:inline"
              />
            </Link>
          )}
        </div>
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
          <SellerMenu shop={shop} grant={grant} tab={tab} pending={pending} />
          <div className="grid min-w-0 gap-5">
            <nav
              aria-label="Collector"
              className="grid grid-cols-4 gap-1 rounded-[14px] border border-white/10 bg-surface p-1.5"
            >
              {Object.entries(sections).map(([key, { label, icon: Icon }]) => (
                <Link
                  key={key}
                  href={"/account?tab=" + key}
                  aria-current={key === tab ? "page" : undefined}
                  className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-[9px] py-2 text-[clamp(0.7rem,3.3vw,0.875rem)] font-semibold text-muted-foreground transition-colors hover:bg-white/5 hover:text-text aria-[current=page]:bg-brand aria-[current=page]:text-bg sm:flex-row sm:gap-2"
                >
                  <Icon aria-hidden size={18} />
                  {label}
                </Link>
              ))}
            </nav>
            <section
              aria-label={
                tab === "apply" ? "Seller verification" : sections[tab].label
              }
              className="grid min-w-0 gap-5"
            >
              {children}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
