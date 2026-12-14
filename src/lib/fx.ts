import { usd } from "@/lib/format";

/** The buyer's second currency at the vendor's own rate; null without one. */
export function altPrice(usd: number | null, rate: number | null) {
  if (usd === null || rate === null || !(rate > 0)) return null;
  return usd * rate;
}

/** "A$64": whole units, because the line already says "approx.". */
export function formatAlt(code: string, n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code,
    maximumFractionDigits: 0,
  }).format(n);
}

const tagFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
});

/**
 * "$42" or "$18.50": the store's one price format (tiles, tag, market line,
 * cart). Cents go only when there are none; tables and receipts keep them so
 * columns line up. Rounded to the cent first, so a summed total still drops them.
 */
export const usdTag = (n: number) =>
  Math.round(n * 100) % 100 === 0 ? tagFmt.format(n) : usd(n);

/**
 * A price as the buyer reads it. A seller's second currency is their buyers'
 * own (LKR for a Colombo store), so it leads; USD, what prices are set in,
 * follows in small print. Without one, USD alone. The converted figure is
 * marked ≈: it rides on a rate the seller typed, and the USD is the price.
 */
export function pricePair(
  usd: number,
  code: string | null,
  rate: number | null,
) {
  const alt = code ? altPrice(usd, rate) : null;
  if (!code || alt === null) return { main: usdTag(usd), sub: null };
  return { main: `≈ ${formatAlt(code, alt)}`, sub: `US${usdTag(usd)}` };
}

/** "LKR 50,725" -> ["LKR", "50,725"], so the unit can sit small beside the number. */
export function splitUnit(tag: string): [string, string] {
  const m = tag.match(/^(\D*?)\s*([\d.,]+)$/);
  return m ? [m[1], m[2]] : ["", tag];
}
