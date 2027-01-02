import { LANGUAGE_LABEL } from "@/lib/format";
import type { Db } from "@/db";
import { listStock } from "@/lib/listings";

export async function auctionOptions(
  db: Db,
  storeId: string,
  filter: { q?: string; id?: string } = {},
) {
  const rows = await listStock(db, storeId, {
    ...filter,
    forAuction: true,
    limit: 101,
  });
  return rows.map((i) => ({
    id: i.id,
    qty: i.free,
    label: [
      i.name,
      i.setName,
      i.number && "#" + i.number,
      i.condition,
      i.grader,
      i.grade,
      LANGUAGE_LABEL[i.language],
    ]
      .filter(Boolean)
      .join(" · "),
  }));
}
export type AuctionOption = Awaited<ReturnType<typeof auctionOptions>>[number];
