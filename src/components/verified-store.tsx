import { BadgeCheck } from "lucide-react";

export function VerifiedStore() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
      <BadgeCheck aria-hidden className="size-4 fill-success text-bg" />
      Verified store
    </span>
  );
}
