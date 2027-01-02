"use server";

import { z } from "zod";
import { metaLine } from "@/app/[slug]/tile";
import { getDb } from "@/db";
import { withLanguage } from "@/lib/format";
import { claimStock, MAX_ACTIVE_LISTINGS } from "@/lib/listings";
import { requireStore } from "@/lib/session";
import { vendorPrice } from "@/lib/vendor-price";

const size = 50;
export async function stockPage(query: string, page: number) {
  const { store } = await requireStore();
  if (store.sellingMode !== "online") throw Error("Online store required");
  const q = z.string().trim().max(100).parse(query);
  const index = z
    .number()
    .int()
    .min(0)
    .max(Math.ceil(MAX_ACTIVE_LISTINGS / size) - 1)
    .parse(page);
  const rows = await claimStock(getDb(), store.id, q, index * size, size + 1);
  return {
    q,
    page: index,
    more: rows.length > size,
    items: rows.slice(0, size).map((r) => ({
      id: r.id,
      name: r.name,
      meta: withLanguage(metaLine(r), r.language),
      qty: r.qty,
      price: vendorPrice(
        r.market,
        store.priceRulePct,
        Number(store.rounding),
        r.overridePrice,
      ),
    })),
  };
}
