import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/session";
import { lots } from "@/lib/auctions";
import { z } from "zod";
export async function GET(
  _req: Request,
  { params }: RouteContext<"/api/auction/[id]">,
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const viewer = (await getCurrentUser())?.id;
  const [lot] = await lots(getDb(), { id, viewer });
  return Response.json(
    lot
      ? {
          phase: lot.phase,
          history: lot.history,
          myBidderName: lot.myBidderName,
          highBidderName: lot.highBidderName,
          offered: lot.offered,
          pendingOffer: lot.pendingOffer,
          secondChance: lot.secondChance,
          owner: lot.owner,
          seq: lot.seq,
          amount: lot.amount,
          next: lot.next,
          now: lot.now,
          ends: lot.ends,
          played: lot.played,
          leading: lot.leading,
          saved: lot.saved,
          deadline: lot.deadline,
          reference: lot.reference,
          resolution: lot.resolution,
          signed: !!viewer,
        }
      : null,
    {
      status: lot ? 200 : 404,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
