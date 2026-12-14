import { describe, expect, it } from "vitest";
import { askMessage, orderMessage, waLink } from "@/lib/whatsapp";

const card = {
  qty: 1,
  price: 147.03,
  name: "Charizard EX",
  setName: "XY Promos",
  number: "XY121",
  condition: "MP",
  grader: null,
  grade: null,
};

describe("orderMessage", () => {
  it("lists each item, the total and the slip line for a transfer", () => {
    const slab = {
      ...card,
      qty: 2,
      price: 20,
      name: "Pikachu",
      condition: null,
      grader: "PSA",
      grade: "10",
    };
    expect(orderMessage("Uzi", "9GGT", [card, slab], true)).toBe(
      [
        "Hi Uzi, about my order 9GGT:",
        "1 x Charizard EX (XY Promos XY121, MP) $147.03",
        "2 x Pikachu (XY Promos XY121, PSA 10) $40.00",
        "Total $187.03",
        "I've paid by bank transfer. Here is the slip:",
      ].join("\n"),
    );
  });

  it("caps a long order at ten lines but totals all of it", () => {
    const text = orderMessage("Uzi", "AB12", Array(12).fill(card), false);
    expect(text.split("\n")).toHaveLength(13);
    expect(text).toContain("and 2 more");
    expect(text).toContain("Total $1,764.36");
  });
});

it("askMessage names the item, its price and its link", () => {
  expect(askMessage("Uzi", card, "https://tcgmart.app/uzi/item/1")).toBe(
    "Hi Uzi, is this still available? Charizard EX (XY Promos XY121, MP) $147.03\nhttps://tcgmart.app/uzi/item/1",
  );
});

it("waLink encodes the message", () => {
  expect(waLink("94771234567", "a b\nc")).toBe(
    "https://wa.me/94771234567?text=a%20b%0Ac",
  );
});
