import { cn } from "cn";
import Image from "next/image";
import { TileLink } from "./item/loading-art";
import { ViewTransition, type CSSProperties } from "react";
import { FadeImage } from "@/components/fade-image";
import { Stamp } from "@/components/stamp";
import { TapeHatch } from "@/components/tape-hatch";
import { pricePair, splitUnit } from "@/lib/fx";
import { isCardArt } from "@/lib/pricing/images";
import { gradeLabel, LANGUAGE_LABEL } from "@/lib/format";
import type { PublicItem } from "@/lib/storefront";
import { LinkPending } from "./link-pending";
import { AddButton } from "./list-island";

// One card-shaped box for every kind, so a row of tiles lines up. A catalog
// card's scan is the card itself and fills it; sealed product and vendor
// photos can be any shape, so they show whole on the surface colour.
const fills = (it: Pick<PublicItem, "kind" | "catalogItemId">) =>
  (it.kind === "raw" || it.kind === "graded") && it.catalogItemId !== null;

const PLACEHOLDER = {
  raw: "Card",
  graded: "Slab",
  sealed: "Sealed",
  other: "Item",
};

// Japanese and Chinese names get their own lang so the right glyphs render.
export const HTML_LANG = { en: undefined, ja: "ja", zh: "zh" } as const;

/** "Base Set 4/102. NM", "PSA 10 · Base Set 4/102", "Sealed" or an other item's category. */
export function metaLine(
  it: Pick<
    PublicItem,
    "kind" | "setName" | "number" | "condition" | "grader" | "grade"
  >,
) {
  if (it.kind === "other") return it.setName || "Other";
  const grade = gradeLabel(it);
  if (it.kind === "sealed") return grade;
  const where = [it.setName, it.number].filter(Boolean).join(" ");
  // Two slabs at one grade differ by card, so the grade leads and the card follows.
  if (it.kind === "graded")
    return [grade || "Graded", where].filter(Boolean).join(" · ");
  return where ? `${where}. ${grade}` : grade;
}

/** "8 left", "Only 3 left", "Last one", the hold line, or "Sold out". Short fits a tile's one line. */
export function stockLine(it: PublicItem, short = false) {
  if (!it.qty) return "Sold out";
  if (!it.available && it.holdMin === null) return "Reserved";
  if (!it.available) {
    const minutes = Math.max(1, it.holdMin ?? 1);
    const time =
      minutes < 60
        ? minutes + " min"
        : Math.floor(minutes / 60) +
          " h" +
          (minutes % 60 ? " " + (minutes % 60) + " min" : "");
    return short
      ? `On hold · ${time} left`
      : `On hold. May return in ${time} if unpaid.`;
  }
  if (it.available === 1) return "Last one";
  return it.available <= 3
    ? `Only ${it.available} left`
    : `${it.available} left`;
}

type ArtItem = Pick<
  PublicItem,
  "imageUrl" | "kind" | "catalogItemId" | "number" | "setName" | "language"
>;

/** Card art or a paper placeholder with the set number in the poster face. */
export function Art(props: {
  it: ArtItem;
  sizes: string;
  eager?: boolean;
  className?: string;
  /** Sold out: fades the art, but never the small print, which must stay readable. */
  dim?: boolean;
  /** Laid over the art, so it never makes the tile taller. */
  children?: React.ReactNode;
  /**
   * Shared name for the tile-to-item-page morph: the same art box on both
   * pages, so the browser grows one into the other. Unique per page.
   */
  morph?: string;
}) {
  const { it } = props;
  // The first row is the page's largest paint, so it never waits on a fade.
  const Img = props.eager ? Image : FadeImage;
  const box = (
    <span
      data-art
      className={cn(
        "relative block aspect-[63/88] overflow-hidden bg-surface",
        props.className,
      )}
    >
      {it.imageUrl ? (
        <Img
          src={it.imageUrl}
          alt=""
          fill
          sizes={props.sizes}
          quality={70}
          // Vendor photos are already stored small, on a host not in remotePatterns.
          unoptimized={!isCardArt(it.imageUrl)}
          loading={props.eager ? "eager" : "lazy"}
          fetchPriority={props.eager ? "high" : "auto"}
          className={cn(
            fills(it) ? "object-cover" : "object-contain p-3",
            props.dim && DIM,
          )}
        />
      ) : (
        // No photo: an empty case well that still says which card it is.
        // Hidden from screen readers: the name and set line already say it.
        <span
          aria-hidden
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3 text-center shadow-[inset_0_0_0_1px_var(--border)]"
        >
          <span
            className={cn(
              "font-display num text-[2rem] leading-none font-black text-muted-foreground",
              props.dim && DIM,
            )}
          >
            {it.number ?? PLACEHOLDER[it.kind]}
          </span>
          {it.setName && (
            <span className="line-clamp-2 text-xs text-muted-foreground">
              {it.setName}
            </span>
          )}
        </span>
      )}
      {it.language !== "en" && it.kind !== "other" && (
        <span className="absolute top-1.5 left-1.5 bg-bg px-1.5 py-0.5 text-xs font-semibold">
          {LANGUAGE_LABEL[it.language]}
        </span>
      )}
      {props.children}
    </span>
  );
  if (!props.morph) return box;
  return (
    <ViewTransition name={props.morph} share="morph" default="none">
      {box}
    </ViewTransition>
  );
}

const DIM = "opacity-60 grayscale-[0.8]";

/** Tiles that animate in: about the first screen on any width. */
const ARRIVE = 12;

export function Tile(props: {
  it: PublicItem;
  slug: string;
  currency: string | null;
  rate: number | null;
  canAdd: boolean;
  /** "Ask at the table" or "Ask the seller", for an unpriced item. */
  askPrice: string;
  eager: boolean;
  /** Place in the grid, for the staggered arrival in showfloor.css. */
  index: number;
}) {
  const { it } = props;
  const soldOut = !it.qty;
  const onHold = !soldOut && !it.available;
  const scarce = !soldOut && !onHold && it.available <= 3;
  const art = (
    <Art
      it={it}
      eager={props.eager}
      // The grid: 2 columns, then 3 from md, then auto-fill near 220px from lg.
      sizes="(min-width:1024px) 220px, (min-width:768px) 30vw, 45vw"
      dim={soldOut}
      morph={`art-${it.id}`}
    >
      {it.originalPrice == null && it.underPct !== null && !soldOut && (
        <Stamp className="absolute bottom-2 left-2 bg-bg">
          {it.underPct}% under market
        </Stamp>
      )}
      {it.isNew && !soldOut && (
        <span className="absolute top-1.5 right-1.5 bg-brand px-1.5 py-0.5 text-xs font-bold tracking-wide text-on-brand uppercase">
          New
        </span>
      )}
      <LinkPending />
    </Art>
  );
  // Every row has a fixed height, so the add buttons line up across a row.
  return (
    <article
      data-tile
      // Only the first screen arrives in steps; a thousand running animations
      // slow the next page tap on a cheap phone.
      style={
        props.index < ARRIVE
          ? ({ "--i": props.index } as CSSProperties)
          : undefined
      }
      className={cn(
        props.index < ARRIVE && "tile-in",
        "relative flex flex-col [contain-intrinsic-size:auto_420px] [content-visibility:auto]",
      )}
    >
      <TileLink
        id={it.id}
        details={{
          name: it.name,
          meta: metaLine(it),
          language: it.kind === "other" ? undefined : HTML_LANG[it.language],
          tag:
            !soldOut && it.price !== null
              ? pricePair(it.price, props.currency, props.rate)
              : null,
        }}
        href={`/${props.slug}/item/${it.id}`}
        className="group flex flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand motion-safe:[&_[data-art]]:transition-transform motion-safe:hover:[&_[data-art]]:-translate-y-1 hover:[&_[data-art]]:ring-2 hover:[&_[data-art]]:ring-brand"
      >
        {onHold ? (
          <TapeHatch label="On hold" className="block">
            {art}
          </TapeHatch>
        ) : (
          art
        )}
        {/* Room for a two-line name, kept below the set line so a short
            name's set still sits right under it and the row stays level. */}
        <div className="mt-2 h-[calc(2lh+2.35rem)] text-[0.96875rem] leading-tight">
          <h2
            lang={HTML_LANG[it.language]}
            className="line-clamp-2 font-semibold group-hover:underline"
          >
            {it.name}
          </h2>
          <span className="num mt-0.5 block text-xs text-muted-foreground">
            <span className="block truncate">
              {it.setName || (it.kind === "other" ? "Other" : "")}
            </span>
            <span className="block truncate font-semibold text-text">
              {[it.number, gradeLabel(it)].filter(Boolean).join(" · ")}
            </span>
          </span>
        </div>
      </TileLink>
      {it.originalPrice != null && (
        <span className="num mt-1 text-xs font-semibold text-brand-text">
          Sale · was{" "}
          <s>{pricePair(it.originalPrice, props.currency, props.rate).main}</s>
        </span>
      )}
      <div className="mt-auto flex h-16 items-end justify-between gap-2">
        {soldOut ? (
          <span />
        ) : (
          <PriceBlock
            it={it}
            currency={props.currency}
            rate={props.rate}
            askPrice={props.askPrice}
          />
        )}
        {props.canAdd &&
          !soldOut &&
          it.price !== null &&
          (onHold ? (
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center bg-surface opacity-40"
            />
          ) : (
            <AddButton
              slug={props.slug}
              id={it.id}
              name={it.name}
              price={it.price}
            />
          ))}
      </div>
      {/* Few left is worth a glance: lamp-coloured with a dot; plenty stays quiet. */}
      <p
        className={cn(
          "mt-1.5 flex items-center gap-1.5 truncate text-xs",
          scarce ? "font-semibold text-brand-text" : "text-muted-foreground",
        )}
      >
        {scarce && (
          <span
            aria-hidden
            className="size-1.5 shrink-0 rounded-full bg-current"
          />
        )}
        {stockLine(it, true)}
      </p>
    </article>
  );
}

function PriceBlock({
  it,
  currency,
  rate,
  askPrice,
}: {
  it: PublicItem;
  currency: string | null;
  rate: number | null;
  askPrice: string;
}) {
  if (it.price === null)
    return <span className="text-sm font-semibold">{askPrice}</span>;
  const { main, sub } = pricePair(it.price, currency, rate);
  const [unit, amount] = splitUnit(main);
  return (
    <span className="flex min-w-0 flex-col">
      {/* The unit sits small, so "LKR 1,250,000" still fits beside the add button. */}
      <span className="font-display num flex items-baseline gap-1 leading-[0.9] font-extrabold">
        <span className="text-[0.8125rem] font-bold tracking-wide text-muted-foreground">
          {unit}
        </span>
        {/* "LKR 91,598" and "A$ 404" read as words; "$2" stays one. */}
        {unit.length > 1 && " "}
        <span className={amount.length > 7 ? "text-xl" : "text-2xl"}>
          {amount}
        </span>
      </span>
      {sub && (
        // One line: wrapped, it overflowed the h-14 row into the set line.
        <span className="num mt-1 text-xs whitespace-nowrap text-muted-foreground">
          {sub}
        </span>
      )}
    </span>
  );
}

/**
 * Same box as a tile so the grid does not jump when stock streams in: each
 * row keeps the tile's own height (two name lines, meta, price row, stock).
 */
export function TileSkeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      <span className="skeleton block aspect-[63/88]" />
      <span className="mt-2 block h-[calc(2lh+2.35rem)] text-[0.96875rem] leading-tight">
        <span className="block h-4 w-3/4 bg-surface" />
        <span className="mt-1.5 block h-3 w-1/2 bg-surface" />
      </span>
      <span className="mt-2 flex h-14 items-end">
        <span className="block h-8 w-16 bg-surface" />
      </span>
      <span className="mt-1.5 flex h-[1.1rem] items-center">
        <span className="block h-3 w-1/3 bg-surface" />
      </span>
    </div>
  );
}
