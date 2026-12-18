"use client";
import { useActionState, useRef } from "react";
import Script from "next/script";
import { TicketButton } from "@/components/ticket-button";
import { Input } from "@/components/ui/input";
import { codeAction } from "./actions";
export function CodeForm({
  siteKey,
  next,
}: {
  siteKey: string | null;
  next: string;
}) {
  const widget = useRef<HTMLDivElement>(null);
  const [s, send, busy] = useActionState(
    async (_: { email?: string; error?: string }, form: FormData) => {
      const res = await codeAction(form);
      if (widget.current) window.turnstile?.reset(widget.current);
      return res;
    },
    {},
  );
  return (
    <form action={send} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      {s.email ? (
        <>
          <p>
            Enter the six-digit code sent to{" "}
            <strong className="break-all">{s.email}</strong>. It expires in five
            minutes.
          </p>
          <input type="hidden" name="email" value={s.email} />
          <label>
            Sign-in code
            <Input
              name="otp"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
            />
          </label>
          <button
            type="button"
            className="underline"
            onClick={() => location.reload()}
          >
            Request another code or change email
          </button>
        </>
      ) : (
        <>
          <p>
            Use your email to save cards, bid or request seller verification. No
            invitation needed.
          </p>
          <label>
            Email
            <Input name="email" type="email" autoComplete="email" required />
          </label>
          {siteKey && (
            <>
              <Script
                src="https://challenges.cloudflare.com/turnstile/v0/api.js"
                onReady={() => {
                  const api = window.turnstile as
                    | {
                        render?: (
                          node: HTMLElement,
                          options: { sitekey: string },
                        ) => void;
                      }
                    | undefined;
                  if (widget.current && !widget.current.children.length)
                    api?.render?.(widget.current, { sitekey: siteKey });
                }}
              />
              <div
                ref={widget}
                className="cf-turnstile"
                data-sitekey={siteKey}
                data-size="flexible"
              />
            </>
          )}
        </>
      )}
      {s.error && (
        <p role="alert" className="text-danger">
          {s.error}
        </p>
      )}
      <TicketButton type="submit" disabled={busy}>
        {busy
          ? "Please wait…"
          : s.email
            ? "Verify and continue"
            : "Email me a code"}
      </TicketButton>
    </form>
  );
}
