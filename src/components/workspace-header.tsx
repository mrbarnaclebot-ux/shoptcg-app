import Link from "next/link";
import {
  CircleUserRound,
  Compass,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";
import { Wordmark } from "./wordmark";
import { SignOut } from "@/app/dashboard/settings/sign-out";

export function WorkspaceHeader({
  vendor,
  admin,
  dashboard = false,
  adminPage = false,
  setup = false,
}: {
  vendor: boolean;
  admin: boolean;
  dashboard?: boolean;
  adminPage?: boolean;
  setup?: boolean;
}) {
  const action =
    "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold hover:bg-surface hover:text-brand-text sm:px-3";
  const tab =
    "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-text aria-[current=location]:bg-brand aria-[current=location]:text-on-brand sm:px-4";
  return (
    <header className="border-b border-border pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-x-1 gap-y-1 px-3 sm:gap-x-3 py-2 sm:px-6 lg:px-8">
        <Wordmark href="/" />
        <div className="flex items-center gap-1">
          <Link
            href="/#auctions"
            className={action}
            aria-label="Browse auctions"
            title="Browse auctions"
          >
            <Compass aria-hidden size={19} />
            <span className="hidden lg:inline">Browse</span>
          </Link>
          {admin && (
            <Link
              href="/admin"
              className={action}
              aria-current={adminPage ? "page" : undefined}
              aria-label="Admin"
              title="Admin"
            >
              <ShieldCheck aria-hidden size={19} />
              <span className="hidden lg:inline">Admin</span>
            </Link>
          )}
          <SignOut compact className={action + " text-muted-foreground"} />
        </div>
        {(vendor || adminPage) && (
          <nav
            aria-label="Workspace"
            className={
              vendor
                ? "grid w-full grid-cols-2 rounded-xl border border-white/10 bg-surface p-1 md:w-auto"
                : "flex"
            }
          >
            <Link
              href="/account"
              className={tab}
              aria-current={!dashboard && !adminPage ? "location" : undefined}
            >
              <CircleUserRound size={18} aria-hidden />
              My account
            </Link>
            {vendor && (
              <Link
                href="/dashboard"
                className={tab}
                aria-current={dashboard ? "location" : undefined}
              >
                <LayoutDashboard size={18} aria-hidden />
                {setup ? "Set up store" : "Dashboard"}
              </Link>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
