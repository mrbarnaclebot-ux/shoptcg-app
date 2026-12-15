"use client";

import { useState } from "react";
import { useSignedIn } from "@/components/seller-link";
import { lineButton } from "@/components/ticket-button";
import { Input } from "@/components/ui/input";

type Answer = { answer: string; section: string | null };

const ERRORS: Record<string, string> = {
  limit: "That's 20 questions this hour. Try again later, or look below.",
  off: "Questions aren't available right now. The topics below cover it all.",
};

/**
 * "Ask the guide", for signed-in sellers: a question answered from this page.
 * Each answer costs a model call, so signed-out visitors don't see it.
 */
export function AskGuide() {
  const signedIn = useSignedIn();
  const [state, setState] = useState<
    | { s: "idle" }
    | { s: "asking" }
    | { s: "answered"; a: Answer }
    | { s: "error"; msg: string }
  >({ s: "idle" });
  if (!signedIn) return null;
  const title = (id: string) =>
    document.getElementById(id)?.textContent?.trim() ?? "that topic";
  return (
    <section
      aria-labelledby="ask-guide"
      className="flex flex-col gap-3 lg:col-span-2"
    >
      <h2 id="ask-guide">Ask the guide</h2>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={async (e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
          if (q.length < 3) return;
          setState({ s: "asking" });
          try {
            const res = await fetch("/api/help-ask", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ q }),
            });
            const body = (await res.json().catch(() => ({}))) as Partial<
              Answer & { error: string }
            >;
            if (res.ok && body.answer)
              setState({
                s: "answered",
                a: { answer: body.answer, section: body.section ?? null },
              });
            else
              setState({
                s: "error",
                msg:
                  ERRORS[body.error ?? ""] ??
                  "Couldn't answer just now. Try again, or look below.",
              });
          } catch {
            setState({ s: "error", msg: "No connection. Try again." });
          }
        }}
      >
        <Input
          name="q"
          required
          minLength={3}
          maxLength={300}
          autoComplete="off"
          placeholder="How do I void a sale?"
          aria-label="Your question"
          className="sm:flex-1"
        />
        <button
          type="submit"
          disabled={state.s === "asking"}
          className={`${lineButton} text-foreground`}
        >
          {state.s === "asking" ? "Reading the guide…" : "Ask"}
        </button>
      </form>
      <div aria-live="polite" className="flex flex-col gap-2">
        {state.s === "answered" && (
          <>
            <p className="whitespace-pre-line text-foreground">
              {state.a.answer}
            </p>
            {state.a.section && (
              <a
                href={`#${state.a.section}`}
                className="self-start font-semibold text-foreground underline decoration-brand decoration-[1.5px] underline-offset-[5px]"
              >
                Read {title(state.a.section)}
              </a>
            )}
            <p className="text-xs">
              Answered by AI from this guide. Check the topic if it matters.
            </p>
          </>
        )}
        {state.s === "error" && <p>{state.msg}</p>}
      </div>
    </section>
  );
}
