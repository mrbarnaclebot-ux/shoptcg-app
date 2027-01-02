// Minor units fit exactly inside Number.MAX_SAFE_INTEGER. Never parse a float.
export const currencies = {
  LKR: 2,
  USD: 2,
  SGD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
  AUD: 2,
  CAD: 2,
  INR: 2,
  MYR: 2,
  PHP: 2,
  THB: 2,
  IDR: 2,
  HKD: 2,
  NZD: 2,
  AED: 2,
  KWD: 3,
  KRW: 0,
};
export const cap = 999999999999;
export function minor(text: string, scale: number) {
  if (!/^\d{1,12}(?:\.\d{1,3})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > scale) return null;
  const value = Number(whole + fraction.padEnd(scale, "0"));
  return value > 0 && value <= cap ? value : null;
}
export function decimal(value: number, scale: number) {
  const digits = String(value).padStart(scale + 1, "0");
  return scale ? digits.slice(0, -scale) + "." + digits.slice(-scale) : digits;
}
export function price(
  lot: { currency: string; scale: number },
  amount: number,
) {
  const [whole, fraction] = decimal(amount, lot.scale).split(".");
  return (
    lot.currency +
    " " +
    Number(whole).toLocaleString("en-US") +
    (fraction ? "." + fraction : "")
  );
}
export const anonymousTerms = "2026-12-21";
export const perAuctionTerms = "2026-12-21-public-name-v1";
export const bidTerms = "2026-12-21-profile-v1";

// Accept names and collector handles, never an email or a contact number.
export function checkDisplayName(
  input: string,
): { error: string } | { value: string } {
  const name = input.normalize("NFKC").trim().replace(/ +/g, " ");
  if (name.length < 2 || name.length > 32)
    return { error: "Display name must be 2–32 characters long." };
  if (!/^\p{L}/u.test(name))
    return { error: "Start your display name with a letter." };
  if (!/^[\p{L}\p{M}\p{N} ._'’-]+$/u.test(name))
    return {
      error:
        "Use only letters, numbers, spaces, periods, underscores, apostrophes or hyphens in your display name.",
    };
  if (/\.(?![\p{N} ]|$)/u.test(name))
    return {
      error:
        "In your display name, follow a period with a number or space, or put it at the end.",
    };
  if ((name.match(/\p{N}/gu)?.length ?? 0) > 5)
    return { error: "Use at most five digits in your display name." };
  if (
    /^(?:you|me|formerbidder|bidder\d*|admin|moderator|seller|owner|tcgmart|support|auctioneer)$/i.test(
      name.replace(/[ ._'’-]/g, ""),
    )
  )
    return { error: "That display name is reserved. Choose another name." };
  return { value: name };
}
export function bidderName(input: string) {
  const checked = checkDisplayName(input);
  return "value" in checked ? checked.value : null;
}
export function auctionClock(seconds: number) {
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
