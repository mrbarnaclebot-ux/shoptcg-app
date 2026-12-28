import { daysBetween } from "@/lib/format";

export type Point = { date: string; market: number };

/**
 * Maps points into a w x h box (y grows down). The range is padded so a flat
 * line sits mid-chart instead of on an edge; `extra` (this table's price) is
 * included so its dashed line is always on the chart.
 */
export function scale(points: Point[], w: number, h: number, extra?: number) {
  const vals = points.map((p) => p.market).concat(extra ?? []);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = (hi - lo || hi || 1) * 0.1;
  const min = lo - pad;
  const max = hi + pad;
  const duration = daysBetween(points[0].date, points.at(-1)!.date);
  return {
    min,
    max,
    x: (i: number) =>
      duration === 0
        ? w / 2
        : (daysBetween(points[0].date, points[i].date) / duration) * w,
    y: (v: number) => h - ((v - min) / (max - min)) * h,
  };
}

/** Only compare observed quotes. A range button is a lookback limit. */
export function trend(points: Point[]) {
  if (points.length < 2) return null;
  const first = points[0],
    last = points.at(-1)!;
  const days = daysBetween(first.date, last.date);
  if (days <= 0 || first.market <= 0) return null;
  const pct = Math.round(((last.market - first.market) / first.market) * 100);
  const interval = days === 1 ? "1 day" : days + " days";
  const dir = pct > 0 ? "up" : pct < 0 ? "down" : "flat";
  return {
    dir,
    text:
      pct === 0
        ? "Flat over " + interval
        : (pct > 0 ? "Up " : "Down ") + Math.abs(pct) + "% in " + interval,
  } as const;
}
