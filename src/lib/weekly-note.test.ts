import { describe, expect, it } from "vitest";
import { lastWeek, writeNote } from "./weekly-note";

describe("lastWeek", () => {
  it("is the Monday to Sunday before this week, from any weekday", () => {
    const want = { from: "2026-12-07", to: "2026-12-13" };
    expect(lastWeek("2026-12-14")).toEqual(want); // Monday
    expect(lastWeek("2026-12-17")).toEqual(want); // Thursday
    expect(lastWeek("2026-12-20")).toEqual(want); // Sunday
  });
  it("crosses a year", () => {
    expect(lastWeek("2027-01-01")).toEqual({
      from: "2026-12-21",
      to: "2026-12-27",
    });
  });
});

describe("writeNote", () => {
  it("says a quiet week in code, without asking a model", async () => {
    const facts = {
      sales: { count: 0 },
      storeVisitors: 0,
      itemsListed: 0,
    } as Parameters<typeof writeNote>[0];
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    try {
      expect((await writeNote(facts))?.headline).toBe("A quiet week");
    } finally {
      if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
    }
  });
});
