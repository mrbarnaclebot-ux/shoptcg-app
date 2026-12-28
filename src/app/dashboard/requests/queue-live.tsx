"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { OrderActions } from "./order-actions";
import { RequestLines } from "@/components/request-lines";
import { Stamp } from "@/components/stamp";
import { StubValue, Ticket } from "@/components/ticket";
import { lineButton, TicketButton } from "@/components/ticket-button";
import type { Line } from "@/lib/request-reads";
import { toast } from "@/lib/toast";
import { clock, useNow } from "@/lib/use-live";
import { PendingNote } from "../pending-sales";
import { useStoreLive } from "../store-live";
import { declineAction, sendTestRequest } from "./actions";

const WARN_MS = 3 * 60_000;
const NEW_MS = 60_000;
const DROP_GRACE_MS = 8_000;

function onlineSub(cb: () => void) {
  addEventListener("online", cb);
  addEventListener("offline", cb);
  return () => {
    removeEventListener("online", cb);
    removeEventListener("offline", cb);
  };
}

/** The queue's live line: status and the pull fallback. The layout's stream chimes. */
export function QueueLive({ pending }: { pending: number }) {
  const router = useRouter();
  const { up } = useStoreLive();
  const online = useSyncExternalStore(
    onlineSub,
    () => navigator.onLine,
    () => true,
  );
  // A stream ending at its five minutes is back within seconds; only a real drop speaks.
  useEffect(() => {
    if (up) return;
    let id: string | undefined;
    const t = setTimeout(() => {
      id = toast.liveDropped(() => router.refresh());
    }, DROP_GRACE_MS);
    return () => {
      clearTimeout(t);
      if (id) toast.dismiss(id);
    };
  }, [up, router]);
  useEffect(() => {
    const before = document.title;
    if (pending) document.title = `(${pending}) Requests`;
    return () => {
      document.title = before;
    };
  }, [pending]);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 text-sm">
        <p
          role="status"
          className="inline-flex items-center gap-2 font-semibold"
        >
          {/* Warning, not the lamp: orange means "tap this". */}
          <span
            aria-hidden
            className={`size-2 rounded-full ${up ? "bg-success" : "bg-warning"}`}
          />
          {up ? "Live" : online ? "Reconnecting" : "Offline"}
        </p>
        {!up && (
          <button
            type="button"
            className={lineButton}
            onClick={() => router.refresh()}
          >
            Check for requests
          </button>
        )}
      </div>
      <PendingNote />
    </div>
  );
}

function age(from: number, now: number) {
  const min = Math.floor((now - from) / 60_000);
  return !now || min < 1
    ? "just now"
    : min < 60
      ? `${min} min ago`
      : min < 1440
        ? `${Math.floor(min / 60)}h ago`
        : `${Math.floor(min / 1440)}d ago`;
}

export type TicketView = {
  id: string;
  code: string;
  buyerName: string | null;
  isTest: boolean;
  createdAt: number;
  expiresAt: number | null;
  onlineOrder: boolean;
  accepted: boolean;
  lines: Line[];
};

export function QueueTicket({ t }: { t: TicketView }) {
  const router = useRouter();
  const now = useNow();
  const left = t.expiresAt === null ? Infinity : t.expiresAt - now;
  const over = Boolean(now) && left <= 0;
  const isNew = Boolean(now) && now - t.createdAt < NEW_MS;
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  // Expiry is lazy on the server: a re-read at zero moves it to the expired group.
  const lapsed = useRef(false);
  useEffect(() => {
    if (!over || lapsed.current) return;
    lapsed.current = true;
    toast.holdLapsed();
    router.refresh();
  }, [over, router]);
  const decline = () =>
    start(async () => {
      const done = await declineAction(t.id).catch(() => null);
      if (!done) {
        toast.notSaved(
          done === null
            ? "Connection lost. Check the request before trying again."
            : "That request is no longer open.",
        );
        setAsking(false);
      }
      router.refresh();
    });
  return (
    <li className={isNew ? "request-new" : undefined}>
      <Ticket
        as="div"
        bodyClassName={t.onlineOrder ? "p-3 sm:p-5" : undefined}
        stub={
          t.onlineOrder ? undefined : (
            <>
              <StubValue k="Code" v={t.code} />
              {t.expiresAt !== null && (
                <StubValue
                  k="Hold"
                  v={clock(t.expiresAt, now)}
                  hold={Boolean(now) && left < WARN_MS}
                />
              )}
            </>
          )
        }
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 [overflow-wrap:anywhere]">
          <span className="font-display text-2xl font-extrabold">
            {t.buyerName ?? "Buyer"}
          </span>
          {t.onlineOrder && <strong className="num">#{t.code}</strong>}
          <span className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-muted-foreground">
            {t.isTest && <Stamp>Test</Stamp>}
            {t.onlineOrder ? (
              <Stamp>{t.accepted ? "Awaiting payment" : "New"}</Stamp>
            ) : (
              isNew && <Stamp>New</Stamp>
            )}
            {age(t.createdAt, now)}
            {t.onlineOrder &&
              (t.expiresAt ? (
                <strong className="tabular-nums">
                  {" "}
                  · {over ? "Released" : clock(t.expiresAt, now) + " to pay"}
                </strong>
              ) : (
                " · Reserved"
              ))}
          </span>
        </div>
        <RequestLines lines={t.lines} />
        <div className="mt-2 flex flex-col gap-3">
          {t.onlineOrder ? (
            <OrderActions
              disabled={over}
              id={t.id}
              accepted={t.accepted}
              lines={t.lines}
            />
          ) : asking ? (
            <>
              <p className="font-semibold">Decline and release items?</p>
              <div className="flex flex-wrap gap-3">
                <TicketButton
                  variant="secondary"
                  disabled={pending}
                  onClick={decline}
                >
                  {pending ? "Declining…" : "Decline"}
                </TicketButton>
                <TicketButton
                  variant="secondary"
                  disabled={pending}
                  onClick={() => setAsking(false)}
                >
                  Keep
                </TicketButton>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-3">
              <TicketButton href={`/dashboard/requests/${t.id}`}>
                Review sale
              </TicketButton>
              <TicketButton variant="secondary" onClick={() => setAsking(true)}>
                Decline
              </TicketButton>
            </div>
          )}
        </div>
      </Ticket>
    </li>
  );
}

export function SendTestRequest() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const res = await sendTestRequest().catch(() => null);
      if (!res) toast.notSaved("Couldn't reach the server. Try again.");
      else if ("empty" in res)
        toast.notSaved("Add stock with a price first, then try the test.");
      router.refresh();
    });
  return (
    <TicketButton variant="secondary" disabled={pending} onClick={send}>
      Send a test request
    </TicketButton>
  );
}
