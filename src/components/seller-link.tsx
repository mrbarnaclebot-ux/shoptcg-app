"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

const KEY = "signed-in";
const EVENT = "signed-in-change";

function subscribe(onChange: () => void) {
  addEventListener(EVENT, onChange);
  addEventListener("storage", onChange);
  return () => {
    removeEventListener(EVENT, onChange);
    removeEventListener("storage", onChange);
  };
}

/** Public pages link to the account. Vendor tools are shown there after a role check. */
export function SellerLink({ className }: { className?: string }) {
  const signedIn = useSignedIn();
  return (
    <Link href={signedIn ? "/account" : "/login"} className={className}>
      {signedIn ? "My account" : "Sign in"}
    </Link>
  );
}

/** Whether a seller is signed in, from the last answer, then the session check. */
export function useSignedIn() {
  const signedIn = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) === "1",
    () => false,
  );
  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/auth/get-session", { signal: ac.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { user?: unknown } | null) => {
        if (s?.user) localStorage.setItem(KEY, "1");
        else localStorage.removeItem(KEY);
        dispatchEvent(new Event(EVENT));
      })
      .catch(() => {});
    return () => ac.abort();
  }, []);
  return signedIn;
}
