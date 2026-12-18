import "server-only";
import { randomBytes } from "node:crypto";
import { getCurrentUser } from "@/lib/session";
import { cookies } from "next/headers";

// Account identifiers never come from a cookie. Guest keys are strictly hex.
export const BUYER_COOKIE = "buyer_sid";
const MAX_AGE = 30 * 24 * 60 * 60;

export async function readBuyerSid() {
  const user = await getCurrentUser();
  if (user) return "account:" + user.id;
  const guest = (await cookies()).get(BUYER_COOKIE)?.value;
  return guest && /^[0-9a-f]{32}$/.test(guest) ? guest : null;
}

/** The phone's id, minted on the first send. Server actions and route handlers only. */
export async function ensureBuyerSid() {
  const current = await readBuyerSid();
  if (current) return current;
  const jar = await cookies();
  const have = jar.get(BUYER_COOKIE)?.value;
  if (have && /^[0-9a-f]{32}$/.test(have)) return have;
  const sid = randomBytes(16).toString("hex");
  jar.set(BUYER_COOKIE, sid, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return sid;
}
