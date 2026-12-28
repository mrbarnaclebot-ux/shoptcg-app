"use server";
import { and, eq, isNull, sql, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { store } from "@/db/schema";
import { requireStore } from "@/lib/session";

import { z } from "zod";

const change = z.object({
  action: z.enum(["start", "pause", "resume", "end"]),
  pct: z.number().int().min(1).max(90),
  until: z.iso.datetime(),
});
export async function updatePromotion(input: z.infer<typeof change>) {
  const { store: s } = await requireStore();
  const result = change.safeParse(input);
  if (!result.success || s.suspendedAt) return "This sale cannot be changed.";
  const { action, pct, until } = result.data;
  const date = new Date(until);
  if (+date <= Date.now()) return "Choose a future end time.";
  const changed = await getDb().transaction(async (tx) => {
    const [saved] = await tx
      .update(store)
      .set({
        promotionPct: action === "end" ? null : pct,
        promotionEnds: action === "end" ? null : date,
        promotionPaused: action === "pause",
      })
      .where(
        and(
          eq(store.id, s.id),
          isNull(store.suspendedAt),
          action === "start"
            ? or(
                isNull(store.promotionEnds),
                sql`${store.promotionEnds}<=now()`,
              )
            : and(
                eq(store.promotionEnds, date),
                eq(store.promotionPct, pct),
                eq(
                  store.promotionPaused,
                  action === "resume" ||
                    (action === "end" && s.promotionPaused),
                ),
              ),
        ),
      )
      .returning({ id: store.id });

    return !!saved;
  });
  if (!changed)
    return "The sale changed. Refresh and check the current settings.";
  revalidatePath("/dashboard/settings/promotions");
  revalidatePath("/dashboard/inventory");
  revalidatePath("/" + s.slug, "layout");
  return null;
}
