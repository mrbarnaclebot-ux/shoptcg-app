import type { Profile } from "@/lib/collector-profile";
import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  Inbox,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Gavel,
  Heart,
  Package,
  Settings2,
  Store,
  type LucideIcon,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/workspace-header";
import { VerifiedStore } from "@/components/verified-store";
import type { access } from "@/lib/access";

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
  profile: Profile | null;
  admin: boolean;
  grant: Awaited<ReturnType<typeof access>>;
  shop?: {
    waiting: number;
    sellingMode: string;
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
      className="group flex min-h-12 flex-col items-center justify-center gap-1 rounded-[9px] px-2 text-center text-sm lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3 lg:text-left font-semibold text-muted-foreground transition-colors hover:bg-white/5 hover:text-text aria-[current=page]:bg-brand/10 aria-[current=page]:text-brand-text"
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
  const label = shop?.suspendedAt
    ? "Store status"
    : pending
      ? "Review pending"
      : verified
        ? "Vendor access"
        : "Request vendor access";
  return (
    <nav
      aria-label="Selling"
      className="min-w-0 self-start rounded-[16px] border border-white/10 bg-surface p-2"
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
      <div className="mt-1 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 [&>:only-child]:col-span-full">
        {shop && (
          <Tool href="/dashboard" icon={Inbox}>
            {shop.sellingMode === "online" ? "Store orders" : "Requests"} (
            {shop.waiting})
          </Tool>
        )}
        {shop && (
          <Tool href="/dashboard/inventory" icon={Boxes}>
            Inventory
          </Tool>
        )}
        {shop && grant?.auctioneer && (
          <Tool href="/dashboard/auctions" icon={Gavel}>
            Manage auctions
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
  profile,
  admin,
  shop,
  grant,
  pending,
  children,
}: Props) {
  return (
    <>
      <WorkspaceHeader vendor={!!grant?.vendor} admin={admin} setup={!shop} />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-3 py-4 sm:gap-5 sm:py-7">
          <Link
            href="/account?tab=settings"
            className="grid size-12 shrink-0 place-content-center overflow-hidden rounded-full border border-brand/25 bg-brand/10 text-lg font-bold text-brand-text sm:size-16 sm:text-xl"
          >
            <span className="sr-only">Edit collector profile </span>
            {profile?.photo ? (
              <Image
                unoptimized
                alt=""
                width={64}
                height={64}
                src={profile.photo}
                className="size-full object-cover"
              />
            ) : profile ? (
              <span>
                {profile.displayName
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => Array.from(w)[0])
                  .join("")
                  .toUpperCase()}
              </span>
            ) : (
              <CircleUserRound aria-hidden size={34} strokeWidth={1.5} />
            )}
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[clamp(2rem,8vw,2.5rem)] leading-none font-black sm:text-5xl">
              My account
            </h1>
            {profile && (
              <p className="mt-1.5 text-sm font-semibold">
                <bdi>{profile.displayName}</bdi>{" "}
                <span className="text-brand-text">@{profile.username}</span>
              </p>
            )}
            <p className="mt-1 text-sm text-muted-foreground">{email}</p>
          </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
          <div
            className={!shop && tab === "apply" ? "hidden lg:block" : "min-w-0"}
          >
            {shop && (
              <details
                className="lg:hidden rounded-xl border border-border bg-surface"
                open={tab === "apply"}
              >
                <summary className="cursor-pointer px-3 py-3 font-semibold">
                  {shop.name} · Store tools
                  {shop.waiting > 0 && " (" + shop.waiting + " waiting)"}
                </summary>
                <SellerMenu
                  shop={shop}
                  grant={grant}
                  tab={tab}
                  pending={pending}
                />
              </details>
            )}
            <div className={shop ? "hidden lg:block" : undefined}>
              <SellerMenu
                shop={shop}
                grant={grant}
                tab={tab}
                pending={pending}
              />
            </div>
          </div>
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
                  className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-[9px] py-2 text-[clamp(0.75rem,3.4vw,0.875rem)] font-semibold text-muted-foreground transition-colors hover:bg-white/5 hover:text-text aria-[current=page]:bg-brand aria-[current=page]:text-bg sm:flex-row sm:gap-2"
                >
                  <Icon aria-hidden size={18} />
                  {key === "orders" && shop ? "Purchases" : label}
                </Link>
              ))}
            </nav>
            <section
              aria-label={
                tab === "apply" ? "Vendor access" : sections[tab].label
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
