import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAll, remaining, combinations } from "../js/cards/deck.js";
import { evaluate, describe, startingHand, startingWords, preflopPercentile, preflopEquity, outs, winChance } from "../js/poker/engine.js";

const ev = (s) => evaluate(parseAll(s));

test("all 2,598,960 five-card hands: exactly the textbook count of each kind", () => {
  const counts = new Array(9).fill(0);
  for (const h of combinations(remaining([]), 5)) counts[evaluate(h).cat]++;
  assert.deepEqual(counts, [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40]);
});

test("best five of seven, with the right names and tie-breaks", () => {
  assert.equal(describe(ev("Ah Kh Qh Jh Th 2c 3d")), "Royal flush");
  assert.equal(describe(ev("As 2d 3c 4h 5s Kd Kc")), "Straight, five high");
  assert.equal(describe(ev("9s 9d 9c 4h 4s 4d 2c")), "Full house, nines full of fours");
  assert.equal(describe(ev("Ks Kd 7c 7h 2s 2d Ac")), "Two pair, kings and sevens");
  assert.equal(describe(ev("2h 5h 9h Jh Kh Ad Ac"), parseAll("2h 5h 9h Jh Kh Ad Ac")), "Flush (hearts), king high");
  assert.ok(ev("As Ad Kc 7h 2s").score > ev("As Ad Qc Jh Ts").score, "kicker decides between equal pairs");
  assert.equal(ev("As Ad Kc 7h 2s 3c 4d").score, ev("Ah Ac Kd 7s 2c 3d 4h").score, "suits never break ties");
  assert.ok(ev("6s 7d 8c 9h Ts").score > ev("As 2d 3c 4h 5s").score, "the wheel is the lowest straight");
});

test("starting hands: names, words and strength", () => {
  assert.equal(startingHand(parseAll("Ah Kh")), "AKs");
  assert.equal(startingHand(parseAll("Td 9c")), "T9o");
  assert.equal(startingHand(parseAll("Qs Qd")), "QQ");
  assert.equal(startingWords(parseAll("Ah Kh")), "ace-king suited (same suit)");
  assert.ok(preflopPercentile(parseAll("As Ad")) > 0.99);
  assert.ok(preflopPercentile(parseAll("3c 2d")) < 0.01, "3-2 offsuit is the weakest against one random hand");
  assert.ok(preflopPercentile(parseAll("7c 2d")) < 0.06);
  assert.ok(Math.abs(preflopEquity(parseAll("As Ad")) - 0.852) < 0.005);
});

test("outs and named draws", () => {
  const flushDraw = outs(parseAll("Ah 7h"), parseAll("2h 9h Kc"));
  assert.ok(flushDraw.draws.some((d) => d.startsWith("flush draw")));
  assert.equal(flushDraw.byHand.find((x) => x.name === "Flush").cards, 9);
  const oesd = outs(parseAll("8c 9d"), parseAll("Ts Jh 2c"));
  assert.ok(oesd.draws.some((d) => d.startsWith("open-ended")));
  assert.equal(oesd.byHand.find((x) => x.name === "Straight").cards, 8);
  assert.equal(outs(parseAll("8c 9d"), []).outs, 0, "no outs before the flop");
});

test("win chance: known match-ups", () => {
  const aaVsRandom = winChance({ hole: parseAll("As Ad"), opponents: 1, seed: 3, trials: 40000 });
  assert.ok(Math.abs(aaVsRandom.equity - 0.852) < 0.012, String(aaVsRandom.equity));
  const vs4 = winChance({ hole: parseAll("As Ad"), opponents: 4, seed: 4 });
  assert.ok(vs4.equity > 0.5 && vs4.equity < 0.6, `aces against 4 players win about 56%: ${vs4.equity}`);
  const made = winChance({ hole: parseAll("Ah Kh"), board: parseAll("Qh Jh Th 2c 3d"), opponents: 3, seed: 5, trials: 2000 });
  assert.equal(made.equity, 1, "a royal flush can't lose");
  const tight = winChance({ hole: parseAll("Kd 9c"), opponents: 1, top: 0.25, seed: 6 });
  const loose = winChance({ hole: parseAll("Kd 9c"), opponents: 1, seed: 6 });
  assert.ok(tight.equity < loose.equity - 0.08, `K9o does worse against raisers: ${tight.equity} vs ${loose.equity}`);
});
