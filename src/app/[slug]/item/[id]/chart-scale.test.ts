import { describe, expect, it } from "vitest";
import { scale, trend } from "./chart-scale";

const pts = (...m: number[]) =>
  m.map((market, i) => ({ date: `2026-01-0${i + 1}`, market }));

describe("scale", () => {
  it("puts min at the bottom and max at the top, inside the padding", () => {
    const s = scale(pts(10, 20), 100, 50);
    expect(s.x(0)).toBe(0);
    expect(s.x(1)).toBe(100);
    expect(s.y(10)).toBeCloseTo(50 - 50 / 12);
    expect(s.y(20)).toBeCloseTo(50 / 12);
  });

  it("centres a flat line and a single point", () => {
    const flat = scale(pts(5, 5, 5), 100, 50);
    expect(flat.y(5)).toBeCloseTo(25);
    const one = scale(pts(7), 100, 50);
    expect(one.x(0)).toBe(50);
    expect(one.y(7)).toBeCloseTo(25);
  });

  it("widens the range to fit this table's price", () => {
    const s = scale(pts(10, 20), 100, 50, 40);
    expect(s.max).toBeGreaterThan(40);
  });
});

describe("trend", () => {
  it("reports whole percent change", () => {
    expect(trend(pts(100, 108))?.text).toBe("Up 8% in 1 day");
    expect(trend(pts(100, 99, 97))).toEqual({
      dir: "down",
      text: "Down 3% in 2 days",
    });
    expect(trend(pts(1))).toBeNull();
    expect(trend(pts(0, 1))).toBeNull();
  });
  it("uses elapsed dates including gaps and changes of year", () => {
    const observations = [
      { date: "2026-12-26", market: 100 },
      { date: "2026-12-27", market: 101 },
      { date: "2027-01-04", market: 98 },
    ];
    expect(trend(observations)?.text).toBe("Down 2% in 9 days");
    expect(scale(observations, 90, 50).x(1)).toBeCloseTo(10);
  });
});
