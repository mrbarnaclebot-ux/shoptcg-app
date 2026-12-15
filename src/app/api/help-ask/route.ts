import { z } from "zod";
import { aiEnabled } from "@/lib/ai";
import { appUrl } from "@/lib/deployed";
import { hourlyLimit } from "@/lib/export-limit";
import { askGuide, MAX_QUESTION } from "@/lib/help-ask";
import { getCurrentUser } from "@/lib/session";

/** Each answer is a paid model call, so 20 an hour per seller. */
const askAllowed = hourlyLimit(20);

const schema = z.object({ q: z.string().trim().min(3).max(MAX_QUESTION) });

/** A signed-in seller's question about the guide; answered from /help only. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== appUrl().origin)
    return new Response(null, { status: 403 });
  if (!aiEnabled()) return Response.json({ error: "off" }, { status: 503 });
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "bad" }, { status: 400 });
  if (!askAllowed(user.id))
    return Response.json({ error: "limit" }, { status: 429 });
  const out = await askGuide(body.data.q).catch(() => null);
  return out
    ? Response.json(out)
    : Response.json({ error: "failed" }, { status: 502 });
}
