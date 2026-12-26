import { test } from "node:test";
import assert from "node:assert/strict";
import { card, rankOf, suitOf, label, longName, parse, parseAll, remaining, rng, draw, combinations } from "../js/cards/deck.js";

test("52 distinct cards, ranks 2–14, four suits", () => {
  const all = remaining([]);
  assert.equal(all.length, 52);
  assert.equal(new Set(all.map((c) => `${rankOf(c)}${suitOf(c)}`)).size, 52);
  assert.equal(rankOf(card(14, 3)), 14);
  assert.equal(suitOf(card(14, 3)), 3);
  assert.equal(label(parse("As")), "A♠");
  assert.equal(label(parse("10h")), "10♥");
  assert.equal(label(parse("Td")), "10♦");
  assert.equal(longName(parse("Qc")), "queen of clubs");
  assert.throws(() => parse("1x"));
  assert.equal(remaining(parseAll("As Kd")).length, 50);
});

test("drawing never repeats a card; the generator repeats with a seed", () => {
  const pool = remaining([]);
  const hand = draw(pool, 10, rng(7));
  assert.equal(new Set(hand).size, 10);
  assert.deepEqual(draw(remaining([]), 5, rng(42)), draw(remaining([]), 5, rng(42)));
  assert.equal([...combinations([1, 2, 3, 4, 5], 3)].length, 10);
});
