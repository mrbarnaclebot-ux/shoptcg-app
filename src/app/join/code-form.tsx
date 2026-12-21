"use client";
import { useActionState, useRef, useState } from "react";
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
  const [email, remember] = useState("");
  const widget = useRef<HTMLDivElement>(null);
  const [s, send, busy] = useActionState(
    async (_: { email?: string; error?: string }, form: FormData) => {
      remember(String(form.get("email") ?? ""));
      if (form.has("restart")) return {};
      const res = await codeAction(form);
      if (widget.current) window.turnstile?.reset(widget.current);
      return res;
    },
    {},
  );
  return (
    <form aria-busy={busy} action={send} className="flex flex-col gap-4">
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
              autoFocus
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
            />
          </label>
        </>
      ) : (
        <>
          <p>
            Use your email to save cards, bid or request seller verification. No
            invitation needed.
          </p>
          <label>
            Email
            <Input
              defaultValue={email}
              name="email"
              type="email"
              autoComplete="email"
              required
            />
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
                className="cf-turnstile min-h-[65px] focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-brand"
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
      {s.email && (
        <button
          type="submit"
          name="restart"
          value="yes"
          formNoValidate
          disabled={busy}
          className="min-h-11 underline"
        >
          Request another code or change email
        </button>
      )}
    </form>
  );
}
