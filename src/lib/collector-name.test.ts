import { expect, test } from "vitest";
import { checkDisplayName } from "./bid-money";

test("display names accept initials and dotted numeric suffixes", () => {
  for (const name of ["Mira.7", "M. Chen", "Léo M.", "O’Neil", "林小明"]) {
    expect(checkDisplayName(name)).toEqual({ value: name });
  }
  expect(checkDisplayName("  Mira．７  ")).toEqual({ value: "Mira.7" });
});

test("display names still reject reserved titles and contact details", () => {
  for (const name of [
    "Admin.",
    "Bidder.7",
    "S’upport",
    "Former. Bidder",
    "Mira..7",
    ".Mira",
    "Mira@example.test",
    "www.example.test",
    "Mira.123.456",
    "M",
    "M".repeat(33),
  ]) {
    expect(checkDisplayName(name)).toHaveProperty("error");
  }
});
