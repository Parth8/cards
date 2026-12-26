import { test } from "node:test";
import assert from "node:assert/strict";
import { STYLES } from "../js/cards/odds.js";

const RAISING = STYLES.raising.range;
import { parseAll } from "../js/cards/deck.js";
import { evaluate, percentile, categoryCounts, winChance } from "../js/teenpatti/engine.js";

const ev = (s) => evaluate(parseAll(s));

test("exactly the standard numbers of each hand among all 22,100", () => {
  const { counts, total } = categoryCounts();
  assert.equal(total, 22100);
  assert.deepEqual(counts, { 6: 52, 5: 48, 4: 720, 3: 1096, 2: 3744, 1: 16440 });
});

test("the ranking: trail > pure sequence > sequence > colour > pair > high card", () => {
  const order = ["2s 2h 2d", "4h 5h 6h", "Qs Kd Ac", "2h 9h Jh", "Ks Kd 2c", "As Kd 9c"].map((h) => ev(h).score);
  for (let i = 1; i < order.length; i++) assert.ok(order[i - 1] > order[i]);
  assert.equal(ev("As Ah Ad").name, "Trail of aces");
  assert.equal(ev("7s 7h 4d").name, "Pair of sevens");
  assert.equal(ev("6s 6h 4d").name, "Pair of sixes");
  assert.equal(ev("2h 9h Jh").name, "Colour (all hearts), jack high");
  assert.equal(ev("As Kd 9c").name, "High card: ace high");
});

test("sequences: A-K-Q highest, then A-2-3, then K-Q-J … 4-3-2; suits don't break ties", () => {
  const akq = ev("As Kd Qc").score;
  const a23 = ev("Ad 2c 3h").score;
  const kqj = ev("Ks Qd Jc").score;
  const t432 = ev("4s 3d 2c").score;
  assert.ok(akq > a23 && a23 > kqj && kqj > t432);
  assert.equal(ev("Ad 2c 3h").name, "Sequence A-2-3");
  assert.equal(ev("Kh Qh Jh").name, "Pure sequence K-Q-J");
  assert.equal(ev("As Kd 9c").score, ev("Ah Kc 9d").score);
  assert.ok(ev("Ks Kd 9c").score > ev("Kh Kc 8d").score, "pairs: the kicker decides");
  assert.ok(ev("Qs Qd 2c").score > ev("Js Jd Ac").score);
});

test("percentiles: trail of aces beats nearly everything, 5-3-2 offsuit almost nothing", () => {
  assert.ok(percentile(ev("As Ah Ad").score) > 0.999);
  assert.ok(percentile(ev("5s 3d 2c").score) < 0.01);
  const pair = percentile(ev("2s 2d 3c").score); // the lowest pair beats every high card hand
  assert.ok(pair > 16440 / 22100 - 0.001 && pair < 0.76);
});

test("win chance: exact against one player, simulated against more, and narrower ranges are harder", () => {
  const pair = parseAll("Ks Kd 9c");
  const one = winChance({ mine: pair, opponents: 1 });
  assert.equal(one.exact, true);
  assert.ok(Math.abs(one.equity - 0.8972) < 0.0005, `a pair of kings beats about 90% of hands: ${one.equity}`);
  const three = winChance({ mine: pair, opponents: 3, seed: 1 });
  assert.ok(three.equity < one.equity - 0.1 && three.equity > 0.65, String(three.equity));
  const vsRaisers = winChance({ mine: pair, opponents: 1, range: RAISING });
  assert.ok(vsRaisers.equity < one.equity - 0.1, String(vsRaisers.equity));
  const blind = winChance({ mine: null, opponents: 3, seed: 2 });
  assert.ok(Math.abs(blind.equity - 0.25) < 0.02, `blind against 3 random hands is about a quarter: ${blind.equity}`);
});

test("house rules for A-2-3: second highest (default), highest, or lowest", async () => {
  const { A23 } = await import("../js/teenpatti/engine.js");
  const s = (h, r) => evaluate(parseAll(h), r).score;
  assert.deepEqual(Object.keys(A23), ["second", "high", "low"]);
  assert.ok(s("As Kd Qc", "second") > s("Ad 2c 3h", "second") && s("Ad 2c 3h", "second") > s("Ks Qd Jc", "second"));
  assert.ok(s("Ad 2c 3h", "high") > s("As Kd Qc", "high"));
  assert.ok(s("Ad 2c 3h", "low") < s("4s 3d 2c", "low") && s("Ad 2c 3h", "low") > s("As Kd Jc", "low"), "still a sequence: beats any colour");
  assert.ok(percentile(s("Ad 2c 3h", "low"), "low") < percentile(s("Ad 2c 3h", "second"), "second"));
});

test("blind opponents hold any hand; seen ones who stay in hold better ones", () => {
  const mine = parseAll("Qs Qd 5c");
  const allSeen = winChance({ mine, opponents: 2, range: RAISING, seed: 9 });
  const oneBlind = winChance({ mine, opponents: 2, blind: 1, range: RAISING, seed: 9 });
  const allBlind = winChance({ mine, opponents: 2, blind: 2, range: RAISING, seed: 9 });
  const random = winChance({ mine, opponents: 2, seed: 9 });
  assert.ok(allSeen.equity < oneBlind.equity && oneBlind.equity < allBlind.equity, `${allSeen.equity} < ${oneBlind.equity} < ${allBlind.equity}`);
  assert.ok(Math.abs(allBlind.equity - random.equity) < 0.015, "all blind is the same as any hands");
  assert.equal(winChance({ mine, opponents: 1, blind: 1, range: RAISING }).equity, winChance({ mine, opponents: 1 }).equity, "exact: one blind opponent");
});

test("soft ranges: weaker hands are rarer among players still in, not impossible", async () => {
  const { weight } = await import("../js/cards/sim.js");
  assert.equal(weight(null, 0.1), 1);
  assert.ok(weight(RAISING, 0.1) < 0.01 && weight(RAISING, 0.95) > 0.95 && Math.abs(weight(RAISING, RAISING.center) - 0.5) < 1e-9);
  const r = winChance({ mine: parseAll("Js Jd 4c"), opponents: 3, range: RAISING, seed: 13 });
  assert.ok(r.se <= 0.0031 && r.trials >= 2000, `adaptive: ${r.trials} deals, ±${r.se}`);
});
