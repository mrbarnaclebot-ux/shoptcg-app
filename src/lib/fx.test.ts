import { describe, expect, it } from "vitest";
import { altPrice, formatAlt, pricePair, splitUnit, usdTag } from "@/lib/fx";

describe("fx", () => {
  it("converts at the vendor rate and needs both values", () => {
    expect(altPrice(42, 1.52)).toBeCloseTo(63.84);
    expect(altPrice(null, 1.52)).toBeNull();
    expect(altPrice(42, null)).toBeNull();
    expect(altPrice(42, 0)).toBeNull();
  });

  it("formats whole units", () => {
    expect(formatAlt("AUD", 63.84)).toBe("A$64");
    expect(formatAlt("JPY", 6384.4)).toBe("¥6,384");
  });
});

describe("usdTag", () => {
  it("drops zero cents only", () => {
    expect(usdTag(42)).toBe("$42");
    expect(usdTag(18.5)).toBe("$18.50");
    expect(usdTag(1310.25)).toBe("$1,310.25");
    // A cart total summed in floats is still whole.
    expect(usdTag(10.7 + 0.3)).toBe("$11");
  });
});

describe("pricePair", () => {
  it("leads with the buyer's currency and keeps USD as the small print", () => {
    expect(pricePair(147.03, "LKR", 345)).toEqual({
      main: "≈ LKR 50,725",
      sub: "US$147.03",
    });
    expect(pricePair(42, null, null)).toEqual({ main: "$42", sub: null });
    // A currency with no rate yet can't be shown, so USD stays alone.
    expect(pricePair(42, "LKR", null)).toEqual({ main: "$42", sub: null });
  });

  it("splits the unit from the number", () => {
    expect(splitUnit("LKR 50,725")).toEqual(["LKR", "50,725"]);
    expect(splitUnit("≈ LKR 50,725")).toEqual(["≈ LKR", "50,725"]);
    expect(splitUnit("A$404")).toEqual(["A$", "404"]);
    expect(splitUnit("$18.50")).toEqual(["$", "18.50"]);
  });
});
