import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { appUrl } from "@/lib/deployed";
import { outboxPath, sendCodeEmail, sendResetEmail } from "@/lib/email";

function createAuth() {
  return betterAuth({
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    // On in production by default: 5 magic-link hits a minute per IP. e2e signs
    // in far faster than that, and outboxPath refuses to run when deployed.
    rateLimit: { enabled: !outboxPath(process.env) },
    // Every sign-in, reset and invite goes through a server action with our own
    // limits (src/lib/sign-in-limit.ts); auth.api still works, HTTP doesn't.
    disabledPaths: [
      "/sign-in/magic-link",
      "/sign-in/email",
      "/sign-up/email",
      "/request-password-reset",
      "/reset-password",
      "/change-password",
    ],
    // Vendors live on their phones: stay signed in for 30 days of no use,
    // refreshed at most daily while they keep using it.
    session: { expiresIn: 30 * 86_400, updateAge: 86_400 },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 3600,
      // The email links straight to our page, not Better Auth's redirect route.
      sendResetPassword: ({ user, token }) => {
        const url = new URL("/login/reset", appUrl());
        url.searchParams.set("token", token);
        return sendResetEmail(user.email, url.toString());
      },
    },
    plugins: [
      emailOTP({
        storeOTP: "hashed",
        expiresIn: 300,
        allowedAttempts: 3,
        otpLength: 6,
        async sendVerificationOTP({ email, otp, type }) {
          if (type === "sign-in") await sendCodeEmail(email, otp);
        },
      }),
      // Must stay last: lets server actions set the session cookie.
      nextCookies(),
    ],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

// Lazy for the same reason as getDb: building must not open the database.
export function getAuth() {
  auth ??= createAuth();
  return auth;
}
