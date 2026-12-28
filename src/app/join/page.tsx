import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell, authLink } from "../login/auth-shell";
import { turnstileSiteKey } from "@/lib/turnstile";
import { getCurrentUser } from "@/lib/session";
import { destination } from "@/lib/access";
import { CodeForm } from "./code-form";
export const metadata = {
  title: "Join or sign in",
  robots: { index: false },
  alternates: { canonical: "/join" },
};
export default function Join(props: PageProps<"/join">) {
  return (
    <AuthShell
      title="Join or sign in"
      signIn={false}
      foot={
        <p>
          By continuing, you agree to the{" "}
          <Link
            className={authLink + " inline-flex min-h-11 items-center"}
            href="/terms"
          >
            terms
          </Link>
          .
        </p>
      }
    >
      <Suspense fallback={<p>Loading sign-in…</p>}>
        <JoinForm {...props} />
      </Suspense>
    </AuthShell>
  );
}
async function JoinForm({ searchParams }: PageProps<"/join">) {
  const next = destination((await searchParams).next ?? "/account");
  if (await getCurrentUser()) redirect(next);
  return (
    <>
      <CodeForm siteKey={turnstileSiteKey()} next={next} />
      <Link
        className={
          authLink + " mt-4 inline-flex min-h-11 items-center rounded-md px-3"
        }
        href={"/login?next=" + encodeURIComponent(next)}
      >
        Use a password
      </Link>
    </>
  );
}
