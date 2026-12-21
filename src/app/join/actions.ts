"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { user } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { getAuth } from "@/lib/auth";
import { destination } from "@/lib/access";
import { humanCheck } from "@/lib/turnstile";
import {
  allowMagicLink,
  allowPasswordTry,
  clientIp,
} from "@/lib/sign-in-limit";
import { outboxPath } from "@/lib/email";
export async function codeAction(
  form: FormData,
): Promise<{ email?: string; error?: string }> {
  const parsed = z
    .email()
    .max(254)
    .safeParse(
      String(form.get("email") ?? "")
        .trim()
        .toLowerCase(),
    );
  if (!parsed.success) return { error: "Enter a valid email address." };
  const email = parsed.data,
    h = await headers(),
    ip = outboxPath(process.env) ? null : clientIp(h);
  const verify = form.has("otp"),
    otp = String(form.get("otp") ?? "");
  if (
    !verify &&
    !(await humanCheck(String(form.get("cf-turnstile-response") ?? ""), ip))
  )
    return { error: "Please complete the human check." };
  const allowed = await getDb().transaction(async (tx) => {
    for (const bucket of [email, ip].filter(Boolean).sort())
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${"otp:" + bucket}))`,
      );
    return verify
      ? allowPasswordTry(tx, email, ip)
      : allowMagicLink(tx, email, ip);
  });
  if (!allowed) return { error: "Too many attempts. Please try later." };
  const next = destination(form.get("next"));
  let newAccount = false;
  try {
    if (!verify) {
      await getAuth().api.sendVerificationOTP({
        body: { email, type: "sign-in" },
        headers: h,
      });
      return { email };
    }
    if (!/^\d{6}$/.test(otp)) return { email, error: "Enter six digits." };
    const [existing] = await getDb()
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email));
    newAccount = !existing;
    await getAuth().api.signInEmailOTP({ body: { email, otp }, headers: h });
  } catch {
    return verify
      ? {
          email,
          error: "Invalid or expired code. Try again or request another.",
        }
      : { error: "Could not send your code. Try again later." };
  }
  redirect(
    newAccount ? "/account/profile?next=" + encodeURIComponent(next) : next,
  );
}
