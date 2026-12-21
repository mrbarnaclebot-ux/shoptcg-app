import { appUrl } from "@/lib/deployed";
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
export const metadata = { alternates: { canonical: "/" } };
export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "TCGMart",
            url: appUrl().origin,
          }).replace(/</g, "\\u003c"),
        }}
      />
      <Suspense
        fallback={
          <div
            role="status"
            className="min-h-screen px-[5%] py-8"
            aria-label="Loading auctions"
          >
            <p className="font-display text-3xl font-black">
              tcgmart<span className="text-brand-text">.</span>app
            </p>
            <div className="grid gap-8 mt-16 md:grid-cols-2">
              <div>
                <p className="font-display font-black text-6xl uppercase md:text-8xl">
                  Find your{" "}
                  <span className="block text-brand-text">chase card.</span>
                </p>
                <p className="mt-6">Loading stores and auctions…</p>
              </div>
              <div className="skeleton aspect-[1.14] rounded-xl" />
            </div>
          </div>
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
