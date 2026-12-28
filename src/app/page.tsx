import { getPublicStore, listPublicStock } from "@/lib/storefront";
import { isCardArt } from "@/lib/pricing/images";
import { gradeLabel } from "@/lib/format";
import { pricePair } from "@/lib/fx";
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
                    Find verified stores, watch your favorite cards and follow
                    live auctions.
                  </p>
                  <div className="actions">
                    <a className="primary" href="#auctions">
                      Browse market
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
                    {["sv3pt5-200", "swsh7-215"].map((card, i) => (
                      <div
                        key={card}
                        className={i === 0 ? "back left art" : "back end art"}
                      >
                        <Image
                          src={`/collector/${card}.png`}
                          alt=""
                          width={360}
                          height={504}
                          sizes="(max-width: 600px) 43vw, (max-width: 900px) 240px, 330px"
                          quality={70}
                          loading="eager"
                        />
                      </div>
                    ))}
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
      .select({
        name: store.name,
        slug: store.slug,
        avatar: store.avatarUrl,
        mode: store.sellingMode,
        state: store.state,
        retail: sellerAccess.vendor,
      })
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
  const featured = stores.find(
    (s) => s.mode === "online" && s.state === "open" && s.retail,
  );
  return (
    <CollectorLanding
      stock={
        !auctions.length && featured ? (
          <Suspense fallback={null}>
            <AvailableCards slug={featured.slug} />
          </Suspense>
        ) : null
      }
      stores={stores.map(({ slug, name, avatar }) => ({ slug, name, avatar }))}
      auctions={auctions}
      signed={!!u}
      seller={!!seller?.vendor}
    />
  );
}

async function AvailableCards({ slug }: { slug: string }) {
  const db = getDb();
  const seller = await getPublicStore(db, slug);
  if (!seller?.verified || !seller.isOpen || seller.sellingMode !== "online")
    return null;
  const stock = await listPublicStock(db, seller, { sort: "new", page: 1 });
  const cards = stock
    .filter((c) => c.available > 0 && c.price != null && c.imageUrl)
    .slice(0, 4);
  if (!cards.length) return null;
  return (
    <div className="shelf">
      <div className="flex items-center justify-between gap-4">
        <strong>Available at {seller.name}</strong>
        <Link href={"/" + slug}>Visit store</Link>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.id}
            href={`/${slug}/item/${card.id}`}
            className="shelf-card"
          >
            <Image
              src={card.imageUrl!}
              alt=""
              width={220}
              height={308}
              sizes="(max-width: 767px) 42vw, 220px"
              quality={70}
              unoptimized={!isCardArt(card.imageUrl!)}
            />
            <strong className="block">{card.name}</strong>
            <span className="block text-sm">
              {[card.number, gradeLabel(card)].filter(Boolean).join(" · ")}
            </span>
            <b className="block tabular-nums">
              {
                pricePair(card.price!, seller.secondCurrency, seller.fxRate)
                  .main
              }
            </b>
          </Link>
        ))}
      </div>
    </div>
  );
}
