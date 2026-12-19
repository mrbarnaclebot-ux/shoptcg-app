import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { sellerApplication, vendorIdentity } from "@/db/schema";
import { getCurrentUser } from "@/lib/session";
import { isAdminEmail } from "@/lib/admin";
import { openId } from "@/lib/vendor-kyc";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; side: string }> },
) {
  const user = await getCurrentUser();
  const { id, side } = await context.params;
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (!user || !isAdminEmail(user.email))
    return new Response(null, { status: 404, headers });
  if (!z.uuid().safeParse(id).success || (side !== "front" && side !== "back"))
    return new Response(null, { status: 404, headers });
  const [row] = await getDb()
    .select({
      front: vendorIdentity.front,
      back: vendorIdentity.back,
      applicant: sellerApplication.userId,
    })
    .from(vendorIdentity)
    .innerJoin(
      sellerApplication,
      eq(sellerApplication.id, vendorIdentity.applicationId),
    )
    .where(
      and(eq(sellerApplication.id, id), isNull(sellerApplication.decision)),
    );
  if (!row || row.applicant === user.id)
    return new Response(null, { status: 404, headers });
  try {
    const bytes = openId(row[side]);
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...headers,
        "Content-Type": "image/jpeg",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
