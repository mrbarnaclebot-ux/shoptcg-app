import "server-only";
import { after } from "next/server";
import { getAuth } from "@/lib/auth";

/** Emails a link to set a new password; same quiet failure as above. */
export function sendResetLink(email: string, headers: Headers) {
  after(() =>
    getAuth()
      .api.requestPasswordReset({ body: { email }, headers })
      .then(
        () => {},
        (err: unknown) => {
          const why = err instanceof Error ? err.message : "unknown";
          console.error(
            "[reset] link failed",
            why.replace(/\S+@\S+/g, "<email>"),
          );
        },
      ),
  );
}
