"use client";
import { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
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
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    const box = menu.current;
    let timer: number | undefined;
    try {
      const saved = JSON.parse(
        sessionStorage.getItem("tcgmart:return") || "null",
      );
      if (saved?.path === path) {
        sessionStorage.removeItem("tcgmart:return");
        if (saved.y > 0)
          timer = window.setTimeout(() => window.scrollTo(0, saved.y), 200);
      }
    } catch {
      /* Storage is optional. */
    }
    if (box) box.open = false;
    function close(e: PointerEvent) {
      if (box && !box.contains(e.target as Node)) box.open = false;
    }
    document.addEventListener("pointerdown", close);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", close);
    };
  }, [path]);
  function switchRole(
    e: React.MouseEvent<HTMLAnchorElement>,
    to: "account" | "dashboard",
  ) {
    if (
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      adminPage ||
      setup ||
      dashboard === (to === "dashboard")
    )
      return;
    try {
      const prefix = "tcgmart:workspace:";
      const from = dashboard ? "dashboard" : "account";
      const safe = (v: string) =>
        /^\/(dashboard(\/(inventory|sales|auctions|settings))?|account)$/.test(
          v,
        );
      sessionStorage.setItem(
        prefix + from,
        JSON.stringify({
          path: safe(path) ? path : "/" + from,
          search: safe(path) ? location.search : "",
          y: window.scrollY,
        }),
      );
      const saved = JSON.parse(sessionStorage.getItem(prefix + to) || "null");
      if (
        saved &&
        safe(saved.path) &&
        (saved.path === "/account") === (to === "account") &&
        (!saved.search || saved.search.startsWith("?"))
      ) {
        e.preventDefault();
        sessionStorage.setItem("tcgmart:return", JSON.stringify(saved));
        router.push(saved.path + saved.search);
      }
    } catch {
      /* Native links still work when storage is unavailable. */
    }
  }
  const action =
    "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold hover:bg-surface hover:text-brand-text sm:px-3";
  const tab =
    "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-text aria-[current=location]:bg-brand aria-[current=location]:text-on-brand sm:px-4";
  return (
    <header className="border-b border-border pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-x-1 gap-y-1 px-3 sm:gap-x-3 py-2 sm:px-6 lg:px-8">
        <Wordmark href="/" />
        <div className="ml-auto flex items-center gap-1 md:order-last md:ml-0">
          <Link
            href="/#auctions"
            className={action}
            aria-label="Browse auctions"
            title="Browse auctions"
          >
            <Compass aria-hidden size={19} />
            <span className="hidden lg:inline">Browse</span>
          </Link>
          <details
            ref={menu}
            className="relative"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.currentTarget.open = false;
                e.currentTarget.querySelector("summary")?.focus();
              }
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                e.currentTarget.open = false;
            }}
          >
            <summary
              className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-brand/30 bg-brand/10 text-brand-text [&::-webkit-details-marker]:hidden"
              aria-label="Account menu"
            >
              <CircleUserRound aria-hidden size={22} />
            </summary>
            <div
              className="absolute right-0 top-13 z-50 grid w-56 rounded-xl border border-border bg-bg p-2 shadow-xl [&_a]:justify-start [&_button]:w-full [&_button]:justify-start [&_button_span]:not-sr-only [&_a_span]:inline [&_a]:px-3 [&_button]:px-3"
              onClick={(e) => {
                if ((e.target as Element).closest("a") && menu.current)
                  menu.current.open = false;
              }}
            >
              <Link href="/account?tab=settings" className={action}>
                <CircleUserRound aria-hidden size={18} />
                Personal settings
              </Link>
              <Link href="/account?tab=apply" className={action}>
                <ShieldCheck aria-hidden size={18} />
                {vendor ? "Vendor access" : "Request vendor access"}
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
          </details>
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
              onClick={(e) => switchRole(e, "account")}
              className={tab}
              aria-current={!dashboard && !adminPage ? "location" : undefined}
            >
              <CircleUserRound size={18} aria-hidden />
              Collector
            </Link>
            {vendor && (
              <Link
                href="/dashboard"
                onClick={(e) => switchRole(e, "dashboard")}
                className={tab}
                aria-current={dashboard ? "location" : undefined}
              >
                <LayoutDashboard size={18} aria-hidden />
                {setup ? "Set up store" : "Seller"}
              </Link>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
