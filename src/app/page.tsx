import { Suspense } from "react";
import { eq, and, isNull, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { sellerAccess, store } from "@/db/schema";
import { getCurrentUser } from "@/lib/session";
import { lots } from "@/lib/auctions";
import { access } from "@/lib/access";
import { PublicFooter } from "@/components/public-chrome";
import { CollectorLanding } from "./collector-landing";
import "./collector.css";
export default function Home() {
  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-screen" aria-label="Loading auctions" />
        }
      >
        <Market />
      </Suspense>
      <PublicFooter />
    </>
  );
}
async function Market() {
  const u = await getCurrentUser(),
    db = getDb();
  const [stores, auctions, seller] = await Promise.all([
    db
      .select({ name: store.name, slug: store.slug, avatar: store.avatarUrl })
      .from(store)
      .innerJoin(sellerAccess, eq(sellerAccess.userId, store.ownerUserId))
      .where(
        and(
          isNull(store.suspendedAt),
          ne(store.state, "off"),
          eq(sellerAccess.reviewed, true),
        ),
      )
      .orderBy(store.name)
      .limit(100),
    lots(db, { viewer: u?.id, limit: 100 }),
    u ? access(db, u.id) : null,
  ]);
  return (
    <CollectorLanding
      stores={stores}
      auctions={auctions}
      signed={!!u}
      seller={!!seller?.vendor}
    />
  );
}
