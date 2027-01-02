import { getDb } from "@/db";
import { liveHub, subscribe } from "@/lib/live";
import { storeOrNull } from "@/lib/session";
import { sseResponse } from "@/lib/sse";

/** The signed-in vendor's own store, live. */
export async function GET(req: Request) {
  const store = await storeOrNull();
  if (!store) return new Response(null, { status: 401 });
  return sseResponse(
    req.signal,
    { key: `u:${store.ownerUserId}`, max: 5 },
    (send) =>
      subscribe(liveHub(getDb()), `s:${store.id}`, (e) =>
        send({ t: e.t, r: e.r }),
      ),
  );
}
