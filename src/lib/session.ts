import "server-only";
import { cache } from "react";
import { access } from "@/lib/access";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { collectorProfile } from "@/db/schema";
import { getDb } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { getAuth } from "@/lib/auth";
import { safeTimeZone } from "@/lib/format";
import { postgresZone } from "@/lib/request-reads";
import { getStoreByOwner } from "@/lib/stores";

export const getCurrentUser = cache(async function getCurrentUser() {
  // headers() first: it ends prerendering before getAuth() opens the database.
  const h = await headers();
  const session = await getAuth().api.getSession({ headers: h });
  return session?.user.emailVerified ? session.user : null;
});

export const purchaseGate = cache(async () => {
  const buyer = await getCurrentUser();
  if (!buyer) return "sign-in" as const;
  const [profile] = await getDb()
    .select({ username: collectorProfile.username })
    .from(collectorProfile)
    .where(eq(collectorProfile.userId, buyer.id));
  return profile ? null : ("profile" as const);
});

export const currentVendor = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return null;
  const grant = await access(getDb(), user.id);
  return grant?.vendor ? { user, grant } : null;
});

export async function requireVendor() {
  const user = await requireUser();
  if (!(await currentVendor())) redirect("/account");
  return user;
}

/** The seller's zone from their browser's cookie; UTC until it has set one. */
export async function sellerTimeZone() {
  const zone = safeTimeZone((await cookies()).get("tz")?.value);
  return postgresZone(getDb(), zone);
}

/** For route handlers, which answer 401 rather than redirect. */
export const storeOrNull = cache(async () => {
  const vendor = await currentVendor();
  return vendor && getStoreByOwner(getDb(), vendor.user.id);
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Re-checked in every admin page and action. */
export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdminEmail(user.email))
    redirect((await currentVendor()) ? "/dashboard" : "/account");
  return user;
}

/** The signed-in vendor and their store; every inventory query is scoped to store.id. */
export async function requireStore() {
  const user = await requireVendor();
  const store = await storeOrNull();
  if (!store) redirect("/dashboard");
  return { user, store };
}
