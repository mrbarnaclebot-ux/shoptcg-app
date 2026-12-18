import { getDb } from "@/db";
import { sellerAccess } from "@/db/schema";
import { seedAllowed } from "@/lib/e2e-seed";
import { getCurrentUser } from "@/lib/session";
// Local vendor fixtures only. The application review journey uses real admin controls.
export async function POST() {
  if (!seedAllowed(process.env)) return new Response(null, { status: 404 });
  const u = await getCurrentUser();
  if (!u || !u.email.endsWith("@example.test"))
    return new Response(null, { status: 403 });
  await getDb()
    .insert(sellerAccess)
    .values({ userId: u.id, vendor: true, auctioneer: true, reviewed: true })
    .onConflictDoNothing();
  return Response.json({ ok: true });
}
