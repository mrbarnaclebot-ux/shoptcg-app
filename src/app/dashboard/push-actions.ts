"use server";

import { z } from "zod";
import { getDb } from "@/db";
import { pushToUser, removePush, savePush } from "@/lib/push";
import { requireUser, requireVendor } from "@/lib/session";

const key = z
  .string()
  .regex(/^[A-Za-z0-9_-]+=*$/)
  .max(200);
// Browser push services only: the server POSTs to this URL on "Test alert".
const PUSH_HOST =
  /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const subSchema = z.object({
  endpoint: z.url({ protocol: /^https$/, hostname: PUSH_HOST }).max(2048),
  keys: z.object({ p256dh: key, auth: key }),
});

/** Stores this browser's push endpoint for the signed-in user (re-owned if it moved). */
export async function savePushSubscription(sub: unknown) {
  const user = await requireUser();
  const parsed = subSchema.safeParse(sub);
  if (!parsed.success) return false;
  await savePush(getDb(), {
    endpoint: parsed.data.endpoint,
    userId: user.id,
    ...parsed.data.keys,
  });
  return true;
}

export async function removePushSubscription(endpoint: string) {
  const user = await requireVendor();
  await removePush(getDb(), user.id, String(endpoint));
}

/** "Test alert": the same path a real request takes, to this vendor's own browsers. */
export async function sendTestPush() {
  const user = await requireVendor();
  await pushToUser(getDb(), user.id, {
    title: "Test alert",
    body: "Requests will look like this when your phone is locked.",
    tag: "test",
    url: "/dashboard",
  });
}
