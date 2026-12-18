"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireStore } from "@/lib/session";
import { publish, settle } from "@/lib/auctions";
import { getDb } from "@/db";
export async function create(form: FormData) {
  const { user, store } = await requireStore();
  const result = await publish(
    getDb(),
    user.id,
    store.id,
    Object.fromEntries(form),
  );
  if (!("id" in result))
    redirect("/dashboard/auctions?error=" + encodeURIComponent(result.error));
  redirect("/dashboard/auctions?published=" + result.id);
}
export async function resolve(form: FormData) {
  const { user } = await requireStore();
  const action = z
    .enum(["cancel", "handed", "released"])
    .parse(form.get("action"));
  const ok = await settle(getDb(), z.uuid().parse(form.get("id")), {
    owner: user.id,
    action,
    reason: String(form.get("reason") ?? "")
      .trim()
      .slice(0, 300),
  });
  if (!ok)
    redirect("/dashboard/auctions?error=Check+the+auction+status+and+reason.");
  refresh();
}
