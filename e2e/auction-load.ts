import { expect } from "@playwright/test";
import { get } from "node:http";

// Run with AUCTION_LOAD=1 against the local e2e server only.
export async function subscribeViewers(url: string, count = 1000) {
  const origin = new URL(url);
  if (origin.hostname !== "localhost" || process.env.RAILWAY_ENVIRONMENT)
    throw Error("Local server required");
  const id = origin.pathname.split("/").pop();
  const endpoint = origin.origin + "/api/live/auction/" + id;
  const abort = new AbortController();
  const timings: number[] = [];
  let started = 0;
  const open = () => {
    const ready = Promise.withResolvers<void>();
    const delivered = Promise.withResolvers<void>();
    let buffer = "";
    const request = get(
      endpoint,
      { agent: false, signal: abort.signal, family: 4 },
      (res) => {
        if (res.statusCode !== 200)
          return ready.reject(Error(String(res.statusCode)));
        res.setEncoding("utf8");
        res.on("data", (part: string) => {
          buffer += part;
          if (buffer.includes('"ready"')) ready.resolve();
          if (buffer.includes('"auction"') && started) {
            timings.push(performance.now() - started);
            delivered.resolve();
            request.destroy();
          }
        });
      },
    );
    request.on("error", (err) => {
      if (!abort.signal.aborted) ready.reject(err);
    });
    return { ready: ready.promise, done: delivered.promise };
  };
  const readers: ReturnType<typeof open>[] = [];
  try {
    while (readers.length < count) {
      const batch = Array.from(
        { length: Math.min(25, count - readers.length) },
        open,
      );
      readers.push(...batch);
      await Promise.all(batch.map((r) => r.ready));
    }
  } catch (error) {
    abort.abort();
    throw error;
  }
  started = performance.now();
  return async () => {
    try {
      await Promise.all(readers.map((r) => r.done));
      expect(timings).toHaveLength(count);
      timings.sort((a, b) => a - b);
      console.log(
        "SSE clients / p95 ms / max ms",
        count,
        timings[Math.floor(count * 0.95)],
        timings.at(-1),
      );
    } finally {
      abort.abort();
    }
  };
}
