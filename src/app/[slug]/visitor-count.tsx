import { cn } from "cn";
import { Users } from "lucide-react";
import { getDb } from "@/db";
import { visitorsToday } from "@/lib/floor";
import { sellerTimeZone } from "@/lib/session";

/** "N visitors today", a plate like the open sign. Reads the tz cookie, so render it inside Suspense. */
export async function VisitorCount(props: {
  storeId: string;
  className?: string;
}) {
  const n = await visitorsToday(
    getDb(),
    props.storeId,
    await sellerTimeZone(),
  ).catch(() => null);
  if (!n) return null;
  return (
    <span className={cn("open-sign", props.className)}>
      <Users aria-hidden className="size-3.5" />
      <span>
        <span className="num text-text">{n.toLocaleString("en-US")}</span>{" "}
        {n === 1 ? "visitor" : "visitors"} today
      </span>
    </span>
  );
}
