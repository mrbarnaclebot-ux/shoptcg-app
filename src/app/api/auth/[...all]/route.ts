import { getAuth } from "@/lib/auth";
// Sign-in, account changes and resets must pass through our server actions.
export function GET(req: Request) {
  if (new URL(req.url).pathname !== "/api/auth/get-session")
    return new Response(null, { status: 404 });
  return getAuth().handler(req);
}
export function POST() {
  return new Response(null, { status: 404 });
}
