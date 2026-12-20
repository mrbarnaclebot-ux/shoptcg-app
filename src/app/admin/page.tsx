import { BidReviews } from "./bid-reviews";
import { headingIcon } from "@/components/bento";
import { Activity, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  bentoColumn,
  bentoLeft,
  bentoPage,
  bentoRight,
} from "@/components/bento";
import { TicketLoading } from "@/components/ticket";
import { lineButton } from "@/components/ticket-button";
import { getDb } from "@/db";
import { listAccounts, SHOWN } from "@/lib/invites";
import { applications } from "@/lib/access";
import { review } from "./actions";
import { checkEnv } from "@/lib/env-check";
import { WorkspaceHeader } from "@/components/workspace-header";
import {
  currentVendor,
  storeOrNull,
  requireAdmin,
  sellerTimeZone,
} from "@/lib/session";
import { lastPriceDate } from "@/lib/sync-prices";
import { VendorControls } from "./vendor-controls";

const LIVE = { open: "Open", paused: "Paused", off: "Not vending" } as const;

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false },
};

type Search = Pick<PageProps<"/admin">, "searchParams">;

export default function AdminPage({ searchParams }: Search) {
  return (
    <Suspense fallback={<TicketLoading>Checking who you are</TicketLoading>}>
      <Admin searchParams={searchParams} />
    </Suspense>
  );
}

async function Admin({ searchParams }: Search) {
  const admin = await requireAdmin();
  const vendor = !!(await currentVendor());
  return (
    <>
      <WorkspaceHeader
        vendor={vendor}
        admin
        adminPage
        setup={vendor && !(await storeOrNull())}
      />
      <main
        className={`mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 pt-8 pb-16 lg:max-w-[1280px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-8 ${bentoPage}`}
      >
        <h1 className="font-display text-4xl font-black lg:col-span-2 lg:mb-8">
          Admin
        </h1>
        <AdminContent searchParams={searchParams} adminId={admin.id} />
      </main>
    </>
  );
}

async function AdminContent({
  searchParams,
  adminId,
}: Search & { adminId: string }) {
  const { q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  const db = getDb();
  const [requests, accounts, timeZone, priced] = await Promise.all([
    applications(db),
    listAccounts(db, q || undefined),
    sellerTimeZone(),
    lastPriceDate(db),
  ]);
  const { warnings } = checkEnv(process.env);
  const day = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone,
  });

  return (
    <>
      <div className={`${bentoColumn} ${bentoLeft}`}>
        <section aria-label="Seller applications" className="grid gap-4">
          <h2 className="font-display text-3xl font-black">
            Seller applications
          </h2>
          {!requests.length && <p>No pending applications.</p>}
          {requests.map(({ application: a, email, store, instagram }) => (
            <form
              key={a.id}
              action={review}
              className="grid gap-3 border-y py-4 [overflow-wrap:anywhere]"
            >
              <input name="id" type="hidden" value={a.id} />
              <strong>
                {a.name} · {a.role}
              </strong>
              <p>
                {email} · {a.region} · {day.format(a.createdAt)}
              </p>
              {store && <p>Current store /{store}</p>}
              {a.userId === adminId ? (
                <p className="text-sm text-muted-foreground">
                  Another admin must review your request.
                </p>
              ) : instagram ? (
                <div className="grid gap-2">
                  <a
                    className="underline"
                    href={instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Instagram profile ↗
                  </a>
                  <div className="flex flex-wrap gap-4">
                    {(["front", "back"] as const).map((side) => (
                      <a
                        key={side}
                        className="inline-flex min-h-11 items-center underline"
                        href={`/api/vendor-identity/${a.id}/${side}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View ID {side} ↗
                      </a>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-danger">
                  This older request has no ID. Request changes so the applicant
                  can resubmit.
                </p>
              )}
              <label>
                Feedback to applicant
                <textarea
                  name="feedback"
                  className="block w-full border p-2"
                  maxLength={500}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {(["approved", "changes", "declined"] as const).map((d, i) => (
                  <button
                    key={d}
                    name="decision"
                    value={d}
                    disabled={
                      a.userId === adminId || (d === "approved" && !instagram)
                    }
                    className={lineButton}
                  >
                    {["Approve", "Request changes", "Decline"][i]}
                  </button>
                ))}
              </div>
            </form>
          ))}
        </section>
        <BidReviews adminId={adminId} />
        <section
          aria-labelledby="system"
          className="flex w-full flex-col gap-3"
        >
          <h2
            id="system"
            className="font-display text-[2rem] leading-none font-black"
          >
            <Activity aria-hidden className={headingIcon} />
            System
          </h2>
          <ul className="divide-y divide-border border-y border-border">
            <li className="py-3">
              {priced
                ? `Card prices last updated ${priced}.`
                : "No card prices stored yet."}
            </li>
            {warnings.map((w) => (
              <li key={w} className="py-3 [overflow-wrap:anywhere]">
                {w}.
              </li>
            ))}
            {warnings.length === 0 && (
              <li className="py-3">
                Mail, push alerts, image uploads and paid prices are all set up.
              </li>
            )}
          </ul>
        </section>
      </div>
      <div className={`${bentoColumn} ${bentoRight}`}>
        <section
          aria-labelledby="accounts"
          className="flex w-full flex-col gap-3"
        >
          <h2
            id="accounts"
            className="font-display text-[2rem] leading-none font-black"
          >
            <Users aria-hidden className={headingIcon} />
            Accounts
          </h2>
          <form action="/admin" role="search" className="flex w-full gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Search accounts</span>
              <input
                type="search"
                name="q"
                defaultValue={q}
                maxLength={100}
                placeholder="Email, store name or link"
                className="h-12 w-full border border-border-strong bg-transparent px-3 text-base"
              />
            </label>
            <button type="submit" className={lineButton}>
              <Search aria-hidden className="size-5" />
              Search
            </button>
          </form>
          {q && accounts.length === 0 && (
            <p className="text-muted-foreground">
              No account matches that.{" "}
              <Link href="/admin" className="font-semibold underline">
                Show everyone
              </Link>
            </p>
          )}
          <ul className="divide-y divide-border border-y border-border">
            {accounts.map((a) => (
              <li key={a.id} className="flex flex-col gap-1 py-3">
                <p className="font-semibold [overflow-wrap:anywhere]">
                  {a.email}
                </p>
                <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  Joined {day.format(a.joined)}.{" "}
                </p>
                {a.slug && a.storeId ? (
                  <>
                    <p className="text-sm [overflow-wrap:anywhere]">
                      <Link
                        href={`/${a.slug}`}
                        className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                      >
                        {a.storeName}
                      </Link>{" "}
                      <span className="text-muted-foreground">
                        /{a.slug}.{" "}
                        {a.suspended ? "Stopped by admin" : LIVE[a.live]}.{" "}
                        {a.inStock} in stock.{" "}
                        {a.lastSale
                          ? `Last sale ${day.format(a.lastSale)}.`
                          : "No sales yet."}
                      </span>
                    </p>
                    <VendorControls
                      storeId={a.storeId}
                      name={a.storeName ?? a.slug}
                      suspended={a.suspended}
                      hasImages={a.hasImages}
                    />
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No store.</p>
                )}
              </li>
            ))}
          </ul>
          {accounts.length === SHOWN && <Capped />}
        </section>
      </div>
    </>
  );
}

function Capped() {
  return (
    <p className="text-sm text-muted-foreground">Showing the newest {SHOWN}.</p>
  );
}
