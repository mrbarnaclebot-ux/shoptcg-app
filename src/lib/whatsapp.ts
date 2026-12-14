import { usd } from "@/lib/format";

// Sales are settled in WhatsApp, so the first message carries what the seller
// needs to answer without opening the dashboard.

type OrderLine = {
  qty: number;
  price: number;
  name: string;
  setName: string | null;
  number: string | null;
  condition: string | null;
  grader: string | null;
  grade: string | null;
};

// A long order still fits a wa.me link; the seller has the rest on the dashboard.
const MAX_LINES = 10;

/** "Base Set 4/102, LP" or "PSA 10": what tells two copies of a card apart. */
function detail(l: Omit<OrderLine, "qty" | "price" | "name">) {
  const where = [l.setName, l.number].filter(Boolean).join(" ");
  const grade = l.grader ? `${l.grader} ${l.grade ?? ""}`.trim() : l.condition;
  return [where, grade].filter(Boolean).join(", ");
}

const line = (l: OrderLine) => {
  const d = detail(l);
  return `${l.qty} x ${l.name}${d ? ` (${d})` : ""} ${usd(l.price * l.qty)}`;
};

/** wa.me with a message to `number` ("94771234567"). */
export const waLink = (number: string, text: string) =>
  `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

/** The buyer's first message about a sent order: code, items, total. */
export function orderMessage(
  storeName: string,
  code: string,
  lines: OrderLine[],
  paidByTransfer: boolean,
) {
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const extra = lines.length - MAX_LINES;
  return [
    `Hi ${storeName}, about my order ${code}:`,
    ...lines.slice(0, MAX_LINES).map(line),
    ...(extra > 0 ? [`and ${extra} more`] : []),
    `Total ${usd(total)}`,
    ...(paidByTransfer
      ? ["I've paid by bank transfer. Here is the slip:"]
      : []),
  ].join("\n");
}

/** A buyer asking about one item before ordering, with its link. */
export function askMessage(
  storeName: string,
  item: Omit<OrderLine, "qty" | "price"> & { price: number | null },
  url: string,
) {
  const d = detail(item);
  const price = item.price === null ? "" : ` ${usd(item.price)}`;
  return `Hi ${storeName}, is this still available? ${item.name}${d ? ` (${d})` : ""}${price}\n${url}`;
}
