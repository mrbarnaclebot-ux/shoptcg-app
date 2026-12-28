import { getDb } from "@/db";
import { requireStore } from "@/lib/session";
import { promotionPreview } from "@/lib/listings";
import { SettingsPage } from "../section";
import { PromotionForm } from "./promotion-form";

export const metadata = { title: "Storewide sale" };
export default function Page() {
  return (
    <SettingsPage title="Storewide sale">
      <Preview />
    </SettingsPage>
  );
}

async function Preview() {
  const { store: s } = await requireStore();
  const db = getDb();
  const { now, count, excluded, examples } = await promotionPreview(db, s.id);
  const until =
    s.promotionEnds && +s.promotionEnds > now
      ? s.promotionEnds.toISOString()
      : null;
  return (
    <PromotionForm
      key={String(until) + s.promotionPaused}
      refreshIn={until ? Math.max(1, Date.parse(until) - now) : null}
      current={
        until
          ? { until, paused: s.promotionPaused, pct: s.promotionPct! }
          : null
      }
      count={count}
      excluded={excluded}
      examples={examples}
    />
  );
}
