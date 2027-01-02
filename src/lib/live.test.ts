import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import type { Db } from "@/db/open";
import { expect, test } from "vitest";
import { createHub, notifyLive, subscribe, type LiveEvent } from "@/lib/live";
import { migratedDb } from "@/lib/test-fixtures";

const tick = () => new Promise((r) => setTimeout(r, 50));

test("a committed notify reaches subscribers, a rolled-back one never does", async () => {
  const db = await migratedDb();
  const hub = createHub(db);
  const got: LiveEvent[] = [];
  const off = await subscribe(hub, "s:store-1", (e) => got.push(e));

  await db.transaction(async (tx) => {
    await notifyLive(tx, { s: "store-1", r: "req-1", t: "new" });
  });
  await db
    .transaction(async (tx) => {
      await notifyLive(tx, { s: "store-1", r: "req-2", t: "new" });
      throw new Error("rollback");
    })
    .catch(() => {});
  await notifyLive(db, { s: "store-2", r: "req-3", t: "new" });
  await tick();
  expect(got).toEqual([{ s: "store-1", r: "req-1", t: "new" }]);

  off();
  await notifyLive(db, { s: "store-1", r: "req-4", t: "expired" });
  await tick();
  expect(got).toHaveLength(1);
});

test.runIf(!!process.env.DATABASE_URL)(
  "two independent Postgres listeners deliver each update once to 200 subscribers",
  async () => {
    const clients = Array.from({ length: 2 }, () =>
      postgres(process.env.DATABASE_URL!, { max: 2, onnotice: () => {} }),
    );
    const [a, b] = clients.map((client) => drizzle(client) as unknown as Db);
    const store = randomUUID();
    const hits = Array.from({ length: 200 }, () => new Set<string>());
    const hubs = [createHub(a), createHub(b)];
    let received = 0;
    const off: (() => void)[] = [];
    try {
      for (let i = 0; i < hits.length; i++) {
        off.push(
          await subscribe(hubs[i % 2], "s:" + store, (e) => {
            received++;
            hits[i].add(e.r);
          }),
        );
      }
      await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          notifyLive(i % 2 ? a : b, { s: store, r: String(i), t: "new" }),
        ),
      );
      await expect.poll(() => received).toBe(2000);
      expect(hits.every((events) => events.size === 10)).toBe(true);
    } finally {
      for (const stop of off) stop();
      await Promise.all(clients.map((c) => c.end({ timeout: 2 })));
    }
  },
);
