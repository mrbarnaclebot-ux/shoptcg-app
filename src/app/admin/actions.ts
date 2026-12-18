"use server";

import { decide } from "@/lib/access";
import { refresh } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { dropImage } from "@/lib/image-store";
import { requireAdmin } from "@/lib/session";
import { setStoreImage, setSuspended } from "@/lib/stores";

/** Stops a vendor's store (it reads as not vending) or lets it run again. */
export async function suspendStoreAction(storeId: string, on: boolean) {
  await requireAdmin();
  if (!z.uuid().safeParse(storeId).success) return false;
  const done = await setSuspended(getDb(), storeId, on === true);
  refresh();
  return done;
}

/** Takes down a vendor's banner and profile image. */
export async function removeStoreImagesAction(storeId: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(storeId).success) return false;
  for (const kind of ["banner", "avatar"] as const)
    await dropImage(await setStoreImage(getDb(), storeId, kind, null));
  refresh();
  return true;
}

export async function review(form: FormData) {
  const admin = await requireAdmin();
  const id = z.uuid().parse(form.get("id")),
    decision = z
      .enum(["approved", "declined", "changes"])
      .parse(form.get("decision"));
  await decide(
    getDb(),
    id,
    admin.id,
    decision,
    String(form.get("feedback") ?? "")
      .trim()
      .slice(0, 500),
  );
  refresh();
}
