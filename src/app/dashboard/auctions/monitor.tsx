"use client";
import { useEffect, useState } from "react";
import { auctionClock } from "@/lib/bid-money";
import { useLive } from "@/lib/use-live";
export function Remaining({ now, end }: { now: number; end: number }) {
  const [elapsed, tick] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => tick(performance.now() - start), 1000);
    return () => clearInterval(timer);
  }, [now]);
  const seconds = Math.max(0, Math.ceil((end - now - elapsed) / 1000));
  return (
    <span className="font-semibold tabular-nums">
      {auctionClock(seconds)} left
    </span>
  );
}
export function Monitor() {
  const connected = useLive("/api/live/auction/store");
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {connected
        ? "Live auction updates"
        : "Reconnecting · checking for bids every 10 seconds"}
    </p>
  );
}
