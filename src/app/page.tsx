import Link from "next/link";
import Image from "next/image";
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
            className="collector"
            aria-busy="true"
            aria-label="Loading auctions"
          >
            <header>
              <div className="wrap nav">
                <Link className="brand" href="/">
                  tcgmart<span>.</span>app
                </Link>
                <Link className="login" href="/account">
                  Account
                </Link>
              </div>
            </header>
            <div className="hero">
              <div className="wrap inner">
                <div className="pitch">
                  <div className="chase-title" aria-hidden="true">
                    <span>Find your</span> <em>chase card.</em>
                  </div>
                  <p>
                    Discover verified TCG stores, watch your favorite cards and
                    bid in live auctions.
                  </p>
                  <div className="actions">
                    <a className="primary" href="#auctions">
                      Explore auctions
                    </a>
                  </div>
                </div>
                <div className="stage">
                  <div className="print">
                    <div className="sun" />
                  </div>
                  <div className="fan">
                    <div className="front art">
                      <Image
                        src="/collector/sv3pt5-199.png"
                        alt=""
                        width={360}
                        height={504}
                        sizes="(max-width: 600px) 43vw, (max-width: 900px) 240px, 330px"
                        quality={70}
                        preload
                      />
                    </div>
                  </div>
                </div>
              </div>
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
