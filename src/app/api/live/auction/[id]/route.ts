import { getDb } from "@/db";
import { liveHub, subscribe } from "@/lib/live";
import { sseResponse } from "@/lib/sse";
import { UUID } from "@/lib/storefront";
import { storeOrNull } from "@/lib/session";
import { addressHash } from "@/app/[slug]/address-hash";
export async function GET(
  req: Request,
  { params }: RouteContext<"/api/live/auction/[id]">,
) {
  const { id } = await params;
  const store = id === "store" ? await storeOrNull() : null;
  if (!store && !UUID.test(id)) return new Response(null, { status: 404 });
  const network = await addressHash();
  const key = store ? "s:auction-" + store.id : "r:auction-" + id;
  return sseResponse(
    req.signal,
    { key: "auctions:" + (network ?? "shared"), max: network ? 100 : 2000 },
    async (send) => {
      const off = await subscribe(liveHub(getDb()), key, () =>
        send({ t: "auction" }),
      );
      send({ t: "ready" });
      return off;
    },
  );
}
