import { Suspense } from "react";
import { WorkspaceHeader } from "@/components/workspace-header";
import { isAdminEmail } from "@/lib/admin";
import { ToastRoot } from "@/components/toast-root";

import { getDb } from "@/db";
import { waitingCount } from "@/lib/request-reads";
import { requireVendor, storeOrNull } from "@/lib/session";
import { DashboardNav } from "./nav";
import { PendingSync } from "./pending-sales";
import { StoreLive } from "./store-live";
import { TimeZoneCookie } from "./time-zone-cookie";

export default function DashboardLayout({
  children,
}: LayoutProps<"/dashboard">) {
  return (
    <Suspense
      fallback={
        <p className="mx-auto p-6" role="status">
          Loading your account…
        </p>
      }
    >
      <VendorWorkspace>{children}</VendorWorkspace>
    </Suspense>
  );
}

async function VendorWorkspace({ children }: { children: React.ReactNode }) {
  const user = await requireVendor();
  const store = await storeOrNull();
  return (
    <ToastRoot>
      <TimeZoneCookie />
      <Suspense>
        <Alerts />
      </Suspense>
      <WorkspaceHeader
        vendor
        admin={isAdminEmail(user.email)}
        dashboard
        setup={!store}
      />
      <div className="flex flex-1 flex-col lg:flex-row">
        {store && <DashboardNav online={store.sellingMode === "online"} />}
        <div className="vendor-content flex min-w-0 flex-1 flex-col border-border pb-[calc(6rem+env(safe-area-inset-bottom))] lg:border-l lg:pb-0">
          {children}
        </div>
      </div>
    </ToastRoot>
  );
}

/**
 * The store's live stream for every dashboard page. A layout keeps its state
 * across navigations, and the stream's re-reads refresh this count with the
 * page. Test requests count: the vendor sends one to hear the chime. Sales
 * saved on the phone while offline send from here too, whatever the page.
 */
async function Alerts() {
  const store = await storeOrNull();
  if (!store) return null;
  const waiting = await waitingCount(getDb(), store.id, { tests: true });
  return (
    <>
      <StoreLive waiting={waiting} />
      <PendingSync />
    </>
  );
}
