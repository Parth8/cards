import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, pct, strengthWord } from "../js/cards/odds.js";

test("break-even, expected value and the verdict", () => {
  const d = decide({ equity: 0.5, pot: 100, call: 50, opponents: 1 });
  assert.equal(d.breakEven, 50 / 150);
  assert.equal(d.ev, 0.5 * 150 - 50);
  assert.equal(d.verdict, "call");
  assert.equal(decide({ equity: 0.2, pot: 100, call: 50, opponents: 1 }).verdict, "fold");
  assert.equal(decide({ equity: 0.35, pot: 100, call: 50, opponents: 1 }).verdict, "close");
  assert.equal(decide({ equity: 0.8, pot: 100, call: 50, opponents: 1 }).verdict, "raise");
  assert.equal(decide({ equity: 0.8, pot: 100, call: 0, opponents: 1 }).verdict, "bet");
  assert.equal(decide({ equity: 0.3, pot: 100, call: 0, opponents: 1 }).verdict, "check");
  assert.equal(decide({ equity: 0.3, pot: NaN, call: 10, opponents: 1 }).verdict, "none");
  assert.equal(decide({ equity: 0.3, pot: 0, call: 0, opponents: 1 }).verdict, "none");
  assert.equal(decide({ equity: 0.45, pot: 100, call: 10, opponents: 4 }).verdict, "call", "45% against 4 players: not strong enough to raise");
});

test("words and numbers", () => {
  assert.equal(pct(0.6234), "62%");
  assert.equal(pct(0.004), "0.4%");
  assert.equal(pct(0.9996), "99.9%");
  assert.equal(pct(1), "100%");
  assert.equal(strengthWord(0.97), "Very strong");
  assert.equal(strengthWord(0.1), "Very weak");
});
