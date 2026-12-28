"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent, useRef } from "react";
import type { PublicLot } from "@/lib/auctions";
import { AuctionCards } from "@/components/auction-cards";
import { follow } from "./account/actions";

type Store = { slug: string; avatar: string | null; name: string };
const cards = [
  ["sv3pt5-199", "Charizard ex #199"],
  ["sv3pt5-200", "Blastoise ex #200"],
  ["sv3pt5-198", "Venusaur ex #198"],
  ["swsh7-215", "Umbreon VMAX #215"],
];
const strokes = Array.from({ length: 66 }, (_, n) => (
  <path
    key={n}
    fill={n % 5 ? "#0c0c11" : "#ff8126"}
    opacity={0.16 + ((n * 13) % 60) / 100}
    transform={"rotate(" + (n * 137.508).toFixed(3) + " 400 340)"}
    d={
      "M" +
      (578 + ((n * 71) % 194)) +
      " 340l-" +
      ((n * 47) % 155) +
      " " +
      (n % 11 === 0 ? 12 : 1 + (n % 4)) +
      "L" +
      (780 + ((n * 37) % 220)) +
      " 340z"
    }
  />
));
function badge(s: Store, hidden = false) {
  return (
    <Link key={s.slug} href={"/" + s.slug} tabIndex={hidden ? -1 : undefined}>
      <span className="avatar">
        {s.avatar ? (
          <Image unoptimized width={44} height={44} alt="" src={s.avatar} />
        ) : (
          s.name[0]
        )}
      </span>
      {s.name}
    </Link>
  );
}
export function CollectorLanding({
  pending = false,
  stores,
  auctions,
  stock,
  signed,
  seller,
}: {
  pending?: boolean;
  stores: Store[];
  auctions: PublicLot[];
  stock: React.ReactNode;
  signed: boolean;
  seller: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    router = useRouter();
  const [card, select] = useState<number | null>(null),
    [paused, pause] = useState(false),
    [sort, setSort] = useState("end");
  const [saved, setSaved] = useState<Record<string, boolean>>({}),
    [busy, setBusy] = useState<Record<string, boolean>>({}),
    [menu, setMenu] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [notice, toast] = useState("");
  const accountLink = (path: string) =>
    signed ? path : "/join?next=" + encodeURIComponent(path);
  const rows =
    sort === "count"
      ? [...auctions].sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0))
      : auctions;
  function openDialog(
    event: MouseEvent<HTMLButtonElement>,
    index: number | null = null,
    isMenu = false,
  ) {
    select(index);
    setMenu(isMenu);
    const panel = dialog.current!;
    panel.style.transformOrigin = event.detail
      ? (100 * event.clientX) / innerWidth +
        "% " +
        (100 * event.clientY) / innerHeight +
        "%"
      : "center";
    if (!panel.open) panel.showModal();
  }
  const directory = (event: MouseEvent<HTMLButtonElement>) => openDialog(event);
  async function save(a: PublicLot) {
    if (!signed)
      return router.push(
        "/join?next=" + encodeURIComponent("/account/auction/" + a.id),
      );
    const next = !(saved[a.id] ?? a.saved);
    setSaved((old) => ({ ...old, [a.id]: next }));
    setBusy((old) => ({ ...old, [a.id]: true }));
    try {
      if (!(await follow(a.id, next))) throw Error();
      toast(next ? "Saved to watchlist" : "Removed from watchlist");
    } catch {
      setSaved((old) => ({ ...old, [a.id]: !next }));
      toast("Couldn't confirm the watchlist change. Check your watchlist.");
    } finally {
      setBusy((old) => ({ ...old, [a.id]: false }));
    }
  }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => toast(""), 2000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (pending) return;
    // A native skip can land before the streamed market replaces its shell.
    // Honour that fragment once, unless the visitor already moved elsewhere.
    if (
      location.hash === "#main" &&
      (document.activeElement === document.body ||
        document.activeElement?.matches(".skip-link"))
    ) {
      document.querySelector<HTMLElement>(".collector main")?.focus();
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = matchMedia(
      "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
    );
    const hero = document.querySelector<HTMLElement>(".collector .hero")!,
      stage = hero.querySelector<HTMLElement>(".stage")!,
      front = hero.querySelector<HTMLElement>(".front")!,
      photo = document.querySelector<HTMLElement>(".collector .photo")!;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!motion.matches) {
        hero.style.removeProperty("--y");
        photo.style.removeProperty("--photo-y");
        return;
      }
      const top = hero.getBoundingClientRect().top;
      hero.style.setProperty(
        "--y",
        String(Math.max(0, Math.min(1, -top / hero.offsetHeight))),
      );
      photo.style.setProperty(
        "--photo-y",
        40 +
          Math.max(
            0,
            Math.min(1, photo.getBoundingClientRect().top / innerHeight),
          ) *
            25 +
          "%",
      );
    };
    const scroll = () => {
      if (motion.matches && !frame) frame = requestAnimationFrame(update);
    };
    const foil = (e: PointerEvent) => {
      if (!reduced.matches && e.pointerType === "mouse") {
        const r = stage.getBoundingClientRect();
        front.style.setProperty(
          "--shine",
          95 - (110 * (e.clientX - r.left)) / r.width + "%",
        );
      }
    };
    const reset = () => front.style.removeProperty("--shine");
    stage.addEventListener("pointermove", foil);
    stage.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", scroll, { passive: true });
    motion.addEventListener("change", update);
    update();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          observer.unobserve(e.target);
          if (!reduced.matches) e.target.classList.add("appeared");
        }
    });
    document
      .querySelectorAll(".collector .sectionhead,.collector .sellIn>div")
      .forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      stage.removeEventListener("pointermove", foil);
      stage.removeEventListener("pointerleave", reset);
      window.removeEventListener("scroll", scroll);
      motion.removeEventListener("change", update);
    };
  }, [auctions, pending]);
  // Streaming sends both the placeholder and the final markup. Only the
  // resolved market owns the document landmarks and interactive controls.
  const Main = pending ? "div" : "main";
  const Title = pending ? "div" : "h1";
  return (
    <div
      className="collector"
      id={pending ? undefined : "top"}
      inert={pending}
      aria-busy={pending}
    >
      <svg
        className="defs"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <symbol id="arrow" viewBox="0 0 24 24">
            <path d="M3 12h18m-7-7 7 7-7 7" />
          </symbol>
          <symbol id="tick" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              stroke="none"
              d="M12 0l3 2.1 3.6.2 1.4 3.3 3 2.1-.5 3.7 1 3.4-2.7 2.6-1 3.4-3.6.8L12 24l-3.5-2.3-3.6-.7-1.1-3.5L.7 15l.8-3.7L1 7.7l3-2.1 1.4-3.3L9 2z"
            />
            <path
              stroke="var(--check,#11121a)"
              strokeWidth="2.6"
              d="m7 12 3.2 3.2L17 8.5"
            />
          </symbol>
          <symbol id="heart" viewBox="0 0 24 24">
            <path d="M20.6 4.9a5.7 5.7 0 0 0-8.6.6A5.7 5.7 0 0 0 3.4 13L12 21l8.6-8a5.7 5.7 0 0 0 0-8.1Z" />
          </symbol>
          <symbol id="star" viewBox="0 0 40 40">
            <path
              fill="currentColor"
              stroke="none"
              d="M20 0C22 16 24 18 40 20 24 22 22 24 20 40 18 24 16 22 0 20 16 18 18 16 20 0Z"
            />
          </symbol>
          <symbol id="inspect" viewBox="0 0 24 24">
            <circle cx="10" cy="10" r="7" />
            <path d="M15 15l6 6M7 10h6M10 7v6" />
          </symbol>
          <symbol id="store" viewBox="0 0 24 24">
            <path d="M3 10v11h18V10M5 3h14l3 5a3.3 3.3 0 0 1-6.6 0 3.4 3.4 0 0 1-6.8 0A3.3 3.3 0 0 1 2 8Zm4 18v-6h6v6" />
          </symbol>
          <symbol id="cross" viewBox="0 0 24 24">
            <path d="m5 5 14 14M5 19 19 5" />
          </symbol>
          <symbol id="pause" viewBox="0 0 24 24">
            <path d="M8 5v14M16 5v14" strokeWidth="3" />
          </symbol>
          <symbol id="play" viewBox="0 0 24 24">
            <path fill="currentColor" d="m6 4 14 8-14 8z" />
          </symbol>
          <symbol id="mark" viewBox="0 0 48 42">
            <path
              d="m6 30-4-17 8-2m2 22-2-27 10-1"
              stroke="currentColor"
              strokeWidth="3.5"
            />
            <rect
              x="18"
              y="4"
              width="25"
              height="35"
              rx="3"
              transform="rotate(11 30 22)"
              fill="currentColor"
              stroke="none"
            />
            <path
              fill="#101015"
              stroke="none"
              d="M32 10Q31 20 40 23Q30 22 28 32Q29 22 20 19Q30 20 32 10"
            />
          </symbol>
        </defs>
      </svg>
      <header>
        <div className="wrap nav">
          <a className="brand" href="#top" aria-label="tcgmart.app">
            <svg>
              <use href="#mark" />
            </svg>
            tcgmart<span>.</span>app
          </a>
          <nav aria-label="Main">
            <a href="#auctions">Auctions</a>
            <button onClick={directory}>Stores</button>
            <Link href={accountLink("/account?tab=apply")}>Sell with us</Link>
          </nav>
          <div className="right">
            <Link
              className="plain"
              href={accountLink("/account?tab=watchlist")}
              aria-label="Watchlist"
            >
              <svg>
                <use href="#heart" />
              </svg>
            </Link>
            {seller && (
              <Link href="/dashboard" className="desk">
                Dashboard
              </Link>
            )}
            <Link
              className="login"
              href={signed ? "/account" : "/login"}
              aria-label={signed ? "My account" : "Seller sign in"}
            >
              {signed ? "Account" : "Sign in"}
            </Link>
            <button
              className="plain mobile"
              aria-label="Menu"
              aria-haspopup="dialog"
              onClick={(event) => openDialog(event, null, true)}
            >
              <svg viewBox="0 0 24 24">
                <path d="M2 5h20M2 12h20M2 19h20" />
              </svg>
            </button>
          </div>
        </div>
      </header>
      <Main id={pending ? undefined : "main"} tabIndex={-1}>
        <section className={pending ? "hero awaiting" : "hero dealing"}>
          <div className="wrap inner">
            <div className="pitch">
              <Title className="chase-title">
                <span>Find your</span> <em>chase card.</em>
              </Title>
              <p>
                Discover verified TCG stores, watch your favorite cards and bid
                in live auctions.
              </p>
              <div className="actions">
                {rows.length > 0 ? (
                  <a className="primary" href="#auctions">
                    Explore auctions{" "}
                    <svg>
                      <use href="#arrow" />
                    </svg>
                  </a>
                ) : null}
                <button
                  className={rows.length ? "secondary" : "primary"}
                  onClick={directory}
                >
                  <svg>
                    <use href="#store" />
                  </svg>
                  Browse stores
                </button>
                {!rows.length && (pending || stock) && (
                  <a className="secondary" href="#auctions">
                    Shop cards
                  </a>
                )}
              </div>
            </div>
            <div
              className="stage"
              onPointerLeave={(event) => {
                if (
                  event.pointerType === "mouse" &&
                  !event.currentTarget.matches(":has(:focus-visible)")
                )
                  setHighlight(0);
              }}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setHighlight(0);
              }}
            >
              <div className="print" aria-hidden="true">
                <div className="sun"></div>
                <svg className="speed" viewBox="0 0 800 680">
                  {strokes}
                </svg>
                <div className="dots"></div>
              </div>
              <div className="fan">
                <button
                  className="back left art"
                  aria-label="Preview Blastoise ex #200"
                  onFocus={() => setHighlight(1)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setHighlight(1);
                  }}
                  onClick={(event) => openDialog(event, 1)}
                >
                  <Image
                    src={"/collector/" + cards[1][0] + ".png"}
                    alt=""
                    width={360}
                    height={504}
                    sizes="(max-width: 600px) 35vw, (max-width: 900px) 180px, 280px"
                    quality={70}
                    loading="eager"
                  />
                </button>
                <span aria-hidden="true" className="sleeve back left">
                  <svg>
                    <use href="#mark" />
                  </svg>
                </span>
                <button
                  className="back end art"
                  aria-label="Preview Umbreon VMAX #215"
                  onFocus={() => setHighlight(3)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setHighlight(3);
                  }}
                  onClick={(event) => openDialog(event, 3)}
                >
                  <Image
                    src={"/collector/" + cards[3][0] + ".png"}
                    alt=""
                    width={360}
                    height={504}
                    sizes="(max-width: 600px) 35vw, (max-width: 900px) 180px, 280px"
                    quality={70}
                    loading="eager"
                  />
                </button>
                <span aria-hidden="true" className="sleeve back end">
                  <svg>
                    <use href="#mark" />
                  </svg>
                </span>
                <button
                  className="front art"
                  aria-label="Preview Charizard ex #199"
                  onFocus={() => setHighlight(0)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setHighlight(0);
                  }}
                  onClick={(event) => openDialog(event, 0)}
                >
                  <Image
                    src={"/collector/" + cards[0][0] + ".png"}
                    alt=""
                    width={360}
                    height={504}
                    sizes="(max-width: 600px) 40vw, (max-width: 900px) 196px, 320px"
                    preload
                    quality={70}
                  />
                </button>
                <span aria-hidden="true" className="sleeve center">
                  <svg>
                    <use href="#mark" />
                  </svg>
                </span>
              </div>
              <svg className="spark s1">
                <use href="#star" />
              </svg>
              <svg className="spark s2">
                <use href="#star" />
              </svg>
              <svg className="spark s3">
                <use href="#star" />
              </svg>
              <svg className="spark s4">
                <use href="#star" />
              </svg>
              <button
                className="label"
                onClick={(event) => openDialog(event, highlight)}
              >
                <span>
                  <svg>
                    <use href="#inspect" />
                  </svg>
                </span>
                <span>
                  <small>Card preview · display only</small>
                  <b key={highlight}>{cards[highlight][1]}</b>
                </span>
                <svg>
                  <use href="#arrow" />
                </svg>
              </button>
            </div>
          </div>
          <button
            type="button"
            className="plain"
            id="replay"
            onClick={() => {
              const hero = document.querySelector(".collector .hero")!;
              hero.classList.add("replaying");
              for (const animation of hero.getAnimations({ subtree: true })) {
                if (
                  animation instanceof CSSAnimation &&
                  animation.effect?.getTiming().iterations !== Infinity
                ) {
                  animation.currentTime = 0;
                  animation.play();
                }
              }
            }}
            aria-label="Replay card reveal"
            title="Replay card reveal"
          >
            <svg viewBox="0 0 24 24">
              <path d="M3 4v6h6M3 10a9 9 0 1 1 2 8" />
            </svg>
          </button>
        </section>
        {pending && (
          <div className="strip" aria-hidden>
            <div className="wrap stripline" />
          </div>
        )}
        {!!stores.length && (
          <section className="strip" aria-label="Verified stores" id="stores">
            <div className="wrap stripline">
              <button className="trusted" onClick={directory}>
                <svg>
                  <use href="#tick" />
                </svg>
                Verified stores
              </button>
              <div
                className={
                  "mask " +
                  (paused ? "paused " : "") +
                  (stores.length < 3 ? "stationary" : "")
                }
              >
                <div className="marquee">
                  {(stores.length >= 3 ? [false, true] : [false]).map(
                    (duplicate) => (
                      <div
                        className="rail"
                        key={String(duplicate)}
                        aria-hidden={duplicate}
                      >
                        {stores.map((s) => badge(s, duplicate))}
                      </div>
                    ),
                  )}
                </div>
              </div>
              {stores.length >= 3 && (
                <button
                  className="plain"
                  id="pauseBtn"
                  onClick={() => pause(!paused)}
                  aria-label={
                    paused ? "Resume store strip" : "Pause store strip"
                  }
                >
                  <svg>
                    <use href={paused ? "#play" : "#pause"} />
                  </svg>
                </button>
              )}
            </div>
          </section>
        )}
        {pending ? (
          <section
            className="paper min-h-96"
            aria-label="Loading marketplace"
          />
        ) : (
          <>
            <section className="paper" id="auctions">
              <div className={rows.length ? "wrap live" : "wrap market-rest"}>
                <div className="sectionhead">
                  <h2>
                    {rows.length
                      ? "Live auctions"
                      : stock
                        ? "Shop cards"
                        : "Auctions"}
                  </h2>
                  {rows.length > 1 && (
                    <label className="sort">
                      Sort by
                      <select
                        id="sort"
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                      >
                        <option value="end">Ending soon</option>
                        <option value="count">Most bids</option>
                      </select>
                    </label>
                  )}
                </div>
                {rows.length ? (
                  <AuctionCards
                    lots={rows}
                    watch={(a) => (
                      <button
                        className="watch"
                        aria-label={"Watch " + a.title}
                        aria-pressed={saved[a.id] ?? a.saved}
                        aria-busy={!!busy[a.id]}
                        disabled={busy[a.id]}
                        onClick={() => save(a)}
                      >
                        <svg>
                          <use href="#heart" />
                        </svg>
                      </button>
                    )}
                  />
                ) : (
                  <>
                    <div className="empty">
                      <p>No auctions are open right now.</p>
                      {!stock && (
                        <button className="primary" onClick={directory}>
                          Browse stores
                        </button>
                      )}
                    </div>
                    {stock}
                  </>
                )}
              </div>
            </section>
            <section className="sell">
              <div className="wrap sellIn">
                <div className="photo">
                  <Image
                    src="/media/table.jpg"
                    alt="A card vendor at a show table"
                    fill
                    sizes="(max-width: 767px) 90vw, 540px"
                    quality={70}
                    loading="lazy"
                    fetchPriority="low"
                    className="object-cover"
                  />
                </div>
                <div>
                  <h2>
                    Bring your
                    <br />
                    <em>trade binder.</em>
                  </h2>
                  <p>
                    Open a store, run auctions or do both. Apply for
                    verification with your collector account.
                  </p>
                  <Link
                    className="primary"
                    href={accountLink("/account?tab=apply")}
                  >
                    Request vendor access{" "}
                    <svg>
                      <use href="#arrow" />
                    </svg>
                  </Link>
                </div>
              </div>
            </section>
          </>
        )}
      </Main>

      {!pending && (
        <dialog ref={dialog} id="directory" aria-labelledby="directory-name">
          <div className="row">
            <strong id="directory-name">
              {menu
                ? "Menu"
                : card === null
                  ? "Verified stores"
                  : cards[card][1]}
            </strong>
            <button
              aria-label="Close"
              className="plain"
              onClick={() => dialog.current?.close()}
            >
              <svg>
                <use href="#cross" />
              </svg>
            </button>
          </div>
          {menu ? (
            <nav aria-label="Main menu">
              <a href="#auctions" onClick={() => dialog.current?.close()}>
                {rows.length ? "Explore auctions" : "Auction status"}
              </a>
              <button type="button" className="min-h-11" onClick={directory}>
                Browse stores
              </button>
              <Link href={accountLink("/account")}>My account</Link>
              <Link href={accountLink("/account?tab=watchlist")}>
                Watchlist
              </Link>
              {seller ? (
                <Link href="/dashboard">Dashboard</Link>
              ) : (
                <Link href={accountLink("/account?tab=apply")}>
                  Request vendor access
                </Link>
              )}
            </nav>
          ) : card === null ? (
            <>
              {stores.length ? (
                stores.map((s) => badge(s))
              ) : (
                <p>New stores appear here once verified.</p>
              )}
              {seller ? (
                <Link href="/dashboard">Dashboard</Link>
              ) : (
                <Link href={accountLink("/account?tab=apply")}>
                  Request vendor access
                </Link>
              )}
              <Link href={accountLink("/account")}>My account</Link>
            </>
          ) : (
            <>
              <Image
                src={"/collector/" + cards[card][0] + ".png"}
                width={360}
                height={504}
                alt={cards[card][1]}
                className="mx-auto"
              />
              <p>
                Gallery card · Image via{" "}
                <a href="https://pokemontcg.io/">Pokémon TCG API</a>
              </p>
              <button
                className="primary"
                onClick={() => select((card + 1) % cards.length)}
              >
                Next card →
              </button>
            </>
          )}
        </dialog>
      )}
      {notice && (
        <div id="feedback" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
