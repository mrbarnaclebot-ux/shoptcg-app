import Link from "next/link";
import { after } from "next/server";
import { getDb } from "@/db";
import { shortDate } from "@/lib/format";
import { sellerTimeZone } from "@/lib/session";
import { weeklyNoteFor } from "@/lib/weekly-note";

/** Last week in a few lines; nothing until it has been written. */
export async function WeeklyNote(props: {
  store: Parameters<typeof weeklyNoteFor>[1];
}) {
  const note = await weeklyNoteFor(
    getDb(),
    props.store,
    await sellerTimeZone(),
    (task) => after(task),
  ).catch(() => null);
  if (!note) return null;
  return (
    <section aria-labelledby="weekly-note" className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Last week, {shortDate(note.from)} to {shortDate(note.to)}
      </p>
      <h2 id="weekly-note" className="text-xl font-bold text-balance">
        {note.body.headline}
      </h2>
      <ul className="flex list-disc flex-col gap-1.5 pl-5">
        {note.body.points.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Written by AI from your sales, stock and visits.{" "}
        <Link
          href={`/dashboard/reports?from=${note.from}&to=${note.to}`}
          className="underline underline-offset-2"
        >
          Exact figures in Reports
        </Link>
      </p>
    </section>
  );
}
