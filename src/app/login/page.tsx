import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, authLink } from "./auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
  alternates: { canonical: "/login" },
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Sign in"
      signIn={false}
      foot={
        <>
          <p>
            By signing in you agree to the{" "}
            <Link
              href="/terms"
              className={`inline-flex min-h-11 items-center ${authLink}`}
            >
              terms
            </Link>
            .
          </p>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
