"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  type MouseEvent,
  useRef,
  type CSSProperties,
} from "react";
import type { PublicLot } from "@/lib/auctions";
import { AuctionArt } from "@/components/auction-art";
import { price } from "@/lib/bid-money";
import { follow } from "./account/actions";

type Store = { slug: string; avatar: string | null; name: string };
const cards = [
  ["sv3pt5-199", "Charizard ex #199"],
  ["sv3pt5-200", "Blastoise ex #200"],
  ["sv3pt5-198", "Venusaur ex #198"],
  ["swsh7-215", "Umbreon VMAX #215"],
];
const strokes = Array.from({ length: 200 }, (_, n) => (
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
function left(end: Date, now: number) {
  const seconds = Math.max(0, Math.ceil((+new Date(end) - now) / 1000));
  return seconds === 0
    ? "Closing"
    : [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":");
}
export function CollectorLanding({
  stores,
  auctions,
  signed,
  seller,
}: {
  stores: Store[];
  auctions: PublicLot[];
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
  const [notice, toast] = useState(""),
    [elapsed, setTime] = useState(auctions[0]?.now ?? 0);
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
    if (!auctions.length) return;
    const base = performance.now();
    const timer = setInterval(
      () => setTime(auctions[0].now + performance.now() - base),
      1000,
    );
    const refresh = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 15000);
    return () => {
      clearInterval(timer);
      clearInterval(refresh);
    };
  }, [auctions, router]);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const hero = document.querySelector<HTMLElement>(".collector .hero")!,
      stage = hero.querySelector<HTMLElement>(".stage")!,
      front = hero.querySelector<HTMLElement>(".front")!,
      photo = document.querySelector<HTMLElement>(".collector .photo")!;
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = hero.getBoundingClientRect().top;
      hero.style.setProperty(
        "--y",
        String(
          reduced.matches
            ? 0
            : Math.max(0, Math.min(1, -top / hero.offsetHeight)),
        ),
      );
      photo.style.backgroundPositionY = reduced.matches
        ? "50%"
        : 40 +
          Math.max(
            0,
            Math.min(1, photo.getBoundingClientRect().top / innerHeight),
          ) *
            25 +
          "%";
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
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
    reduced.addEventListener("change", scroll);
    update();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          observer.unobserve(e.target);
          if (!reduced.matches) e.target.classList.add("appeared");
        }
    });
    document
      .querySelectorAll(
        ".collector .lot,.collector .sectionhead,.collector .sellIn>div",
      )
      .forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      stage.removeEventListener("pointermove", foil);
      stage.removeEventListener("pointerleave", reset);
      window.removeEventListener("scroll", scroll);
      reduced.removeEventListener("change", scroll);
    };
  }, [auctions]);
  return (
    <div className="collector" id="top">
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
          <symbol id="hammer" viewBox="0 0 24 24">
            <path d="m2 22 12-12M8 6l5-5 10 10-5 5zM10 8l5-5m1 11 5-5M14 22h8" />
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
            <Link href="/account?tab=apply">Sell with us</Link>
          </nav>
          <div className="right">
            <Link
              className="plain"
              href="/account?tab=watchlist"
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
      <main>
        <section className="hero dealing">
          <div className="wrap inner">
            <div className="pitch">
              <h1>
                <span>Find your</span> <em>chase card.</em>
              </h1>
              <p>
                Discover verified TCG stores, watch your favorite cards and bid
                in live auctions.
              </p>
              <div className="actions">
                <a className="primary" href="#auctions">
                  Explore auctions{" "}
                  <svg>
                    <use href="#arrow" />
                  </svg>
                </a>
                <button className="secondary" onClick={directory}>
                  <svg>
                    <use href="#store" />
                  </svg>
                  Browse stores
                </button>
              </div>
            </div>
            <div className="stage">
              <div className="print" aria-hidden="true">
                <div className="sun"></div>
                <svg className="speed" viewBox="0 0 800 680">
                  {strokes}
                </svg>
                <div className="dots"></div>
              </div>
              <div className="fan">
                <button
                  className="back left art c1"
                  aria-label="Preview Blastoise ex #200"
                  onClick={(event) => openDialog(event, 1)}
                />
                <span aria-hidden="true" className="sleeve back left">
                  <svg>
                    <use href="#mark" />
                  </svg>
                </span>
                <button
                  className="back end art c3"
                  aria-label="Preview Umbreon VMAX #215"
                  onClick={(event) => openDialog(event, 3)}
                />
                <span aria-hidden="true" className="sleeve back end">
                  <svg>
                    <use href="#mark" />
                  </svg>
                </span>
                <button
                  className="front art c0"
                  aria-label="Preview Charizard ex #199"
                  onClick={(event) => openDialog(event, 0)}
                />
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
                onClick={(event) => openDialog(event, 0)}
              >
                <span>
                  <svg>
                    <use href="#hammer" />
                  </svg>
                </span>
                <span>
                  <small>Collector spotlight</small>
                  <b>Charizard ex #199</b>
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
        <section className="paper" id="auctions">
          <div className="wrap live">
            <div className="sectionhead">
              <h2>Live auctions</h2>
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
            </div>
            {rows.length ? (
              <div id="lots">
                {rows.map((a, i) => (
                  <article
                    className="lot"
                    key={a.id}
                    style={{ "--wait": (i % 4) * 35 + "ms" } as CSSProperties}
                  >
                    <div
                      className="lotart"
                      style={
                        {
                          "--tint": [
                            "#edb38c",
                            "#abcfee",
                            "#b7dcc1",
                            "#c5b9e9",
                          ][i % 4],
                        } as CSSProperties
                      }
                    >
                      <Link
                        className="show"
                        href={"/account/auction/" + a.id}
                        aria-label={"View " + a.title}
                      >
                        <span className="art">
                          {a.image ? (
                            <AuctionArt id={a.id}>
                              <Image
                                width={210}
                                height={294}
                                unoptimized
                                src={a.image}
                                alt=""
                              />
                            </AuctionArt>
                          ) : (
                            <svg className="fallback">
                              <use href="#mark" />
                            </svg>
                          )}
                        </span>
                      </Link>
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
                      <span className="timer">
                        {a.phase === "scheduled"
                          ? "Upcoming"
                          : left(a.ends, elapsed)}
                      </span>
                    </div>
                    <Link href={"/account/auction/" + a.id} className="name">
                      {a.title}
                    </Link>
                    <Link href={"/" + a.slug} className="vendor">
                      {a.name}
                      <svg>
                        <use href="#tick" />
                      </svg>
                    </Link>
                    <div className="row">
                      <span className="price">
                        {price(a, a.amount ?? a.opening)}
                      </span>
                      <span className="small">
                        {a.seq ? a.seq + " bids" : "Opening bid"}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty">
                <p>
                  No auctions are open right now. Check back for the next drop.
                </p>
                <button className="primary" onClick={directory}>
                  Browse stores
                </button>
              </div>
            )}
          </div>
        </section>
        <section className="sell">
          <div className="wrap sellIn">
            <div
              className="photo"
              role="img"
              aria-label="A card vendor at a show table"
            ></div>
            <div>
              <h2>
                Bring your
                <br />
                <em>trade binder.</em>
              </h2>
              <p>
                Open a store, run auctions or do both. Apply for verification
                with your collector account.
              </p>
              <Link className="primary" href="/account?tab=apply">
                Request vendor access{" "}
                <svg>
                  <use href="#arrow" />
                </svg>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <dialog ref={dialog} id="directory" aria-labelledby="directory-name">
        <div className="row">
          <strong id="directory-name">
            {menu ? "Menu" : card === null ? "Verified stores" : cards[card][1]}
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
              Explore auctions
            </a>
            <button type="button" className="min-h-11" onClick={directory}>
              Browse stores
            </button>
            <Link href="/account">My account</Link>
            <Link href="/account?tab=watchlist">Watchlist</Link>
            {seller ? (
              <Link href="/dashboard">Dashboard</Link>
            ) : (
              <Link href="/account?tab=apply">Request vendor access</Link>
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
              <Link href="/account?tab=apply">Request vendor access</Link>
            )}
            <Link href="/account">My account</Link>
          </>
        ) : (
          <>
            <Image
              src={"/collector/" + cards[card][0] + ".png"}
              unoptimized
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
      {notice && (
        <div id="feedback" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
