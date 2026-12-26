// Teen Patti: three cards each, highest hand wins. Standard ranking, high to low:
//   Trail (three of a kind) · Pure sequence (straight flush) · Sequence (straight) ·
//   Colour (flush) · Pair · High card
// Sequences: A-K-Q is the highest, then A-2-3, then K-Q-J down to 4-3-2 (the most common
// house rule; tables that rank A-2-3 highest or lowest are covered by `a23`). Suits never break
// a tie: identical ranks split the pot.
// Pure functions only. Tested in tests/teenpatti.test.mjs.

import { rankOf, suitOf, rankChar, rankName, rankPlural, SUIT_NAME, remaining, draw, combinations, rng } from "../cards/deck.js";

export const CATEGORIES = [
  { cat: 6, name: "Trail", also: "three of a kind, also called a set or trio", example: "K♠ K♥ K♦" },
  { cat: 5, name: "Pure sequence", also: "three in a row, all one suit (a straight flush)", example: "7♥ 8♥ 9♥" },
  { cat: 4, name: "Sequence", also: "three in a row, mixed suits (a run or straight)", example: "4♣ 5♦ 6♠" },
  { cat: 3, name: "Colour", also: "all one suit, not in a row (a flush)", example: "2♦ 8♦ J♦" },
  { cat: 2, name: "Pair", also: "two of the same rank", example: "9♠ 9♣ 4♥" },
  { cat: 1, name: "High card", also: "none of the above: your highest card counts", example: "A♣ 9♦ 5♠" },
];
export const categoryName = (cat) => CATEGORIES.find((c) => c.cat === cat).name;

const B = 17; // ranks 2–14, and 15–16 for the top sequences, fit in base 17

/** Where A-2-3 ranks among sequences, by house rule. */
export const A23 = {
  second: { label: "Second highest", words: "A-K-Q highest, then A-2-3" },
  high: { label: "Highest", words: "A-2-3 highest, then A-K-Q" },
  low: { label: "Lowest", words: "A-2-3 the lowest, below 4-3-2" },
};
const A23_VALUE = { second: 14, high: 16, low: 3 }; // A-K-Q is 15; K-Q-J … 4-3-2 are 13 … 4

/**
 * Score a 3-card hand: a bigger number is a better hand, equal numbers tie.
 * Returns { cat, score, top: ranks that decide ties, name }.
 */
export function evaluate(hand, a23 = "second") {
  const r = hand.map(rankOf).sort((a, b) => b - a);
  const flush = suitOf(hand[0]) === suitOf(hand[1]) && suitOf(hand[1]) === suitOf(hand[2]);
  const run = r[0] - r[1] === 1 && r[1] - r[2] === 1;
  const lowAce = r[0] === 14 && r[1] === 3 && r[2] === 2; // A-2-3
  let cat;
  let top;
  if (r[0] === r[2]) {
    cat = 6;
    top = [r[0], 0, 0];
  } else if (run || lowAce) {
    cat = flush ? 5 : 4;
    // A-K-Q beats A-2-3, which beats K-Q-J … 4-3-2
    top = [r[0] === 14 && r[1] === 13 ? 15 : lowAce ? A23_VALUE[a23] : r[0], 0, 0];
  } else if (flush) {
    cat = 3;
    top = r;
  } else if (r[0] === r[1] || r[1] === r[2]) {
    cat = 2;
    const pair = r[1];
    top = [pair, r[0] === pair ? r[2] : r[0], 0];
  } else {
    cat = 1;
    top = r;
  }
  return { cat, score: cat * B ** 3 + top[0] * B * B + top[1] * B + top[2], name: describe(cat, r, hand, lowAce) };
}

function describe(cat, r, hand, lowAce) {
  const run = lowAce ? "A-2-3" : r.map(rankChar).join("-");
  switch (cat) {
    case 6:
      return `Trail of ${rankPlural(r[0])}`;
    case 5:
      return `Pure sequence ${run}`;
    case 4:
      return `Sequence ${run}`;
    case 3:
      return `Colour (all ${SUIT_NAME[suitOf(hand[0])]}), ${rankName(r[0])} high`;
    case 2:
      return `Pair of ${rankPlural(r[1])}`;
    default:
      return `High card: ${rankName(r[0])} high`;
  }
}

/* ---------------- how strong is a hand, out of every possible hand ---------------- */

const tables = {};

/** All 22,100 hands, scored once per house rule: for percentiles and how common each kind is. */
function allHands(a23 = "second") {
  if (tables[a23]) return tables[a23];
  const scores = [];
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const h of combinations(remaining([]), 3)) {
    const e = evaluate(h, a23);
    scores.push(e.score);
    counts[e.cat]++;
  }
  scores.sort((a, b) => a - b);
  // percentile of each distinct score: share of hands it beats, ties counted as half
  const pct = new Map();
  let i = 0;
  while (i < scores.length) {
    let j = i;
    while (j < scores.length && scores[j] === scores[i]) j++;
    pct.set(scores[i], (i + (j - i) / 2) / scores.length);
    i = j;
  }
  tables[a23] = { total: scores.length, counts, pct };
  return tables[a23];
}

/** Share of all possible hands this hand beats (0–1), ties counted as half. */
export const percentile = (score, a23 = "second") => allHands(a23).pct.get(score);

/** How many of the 22,100 hands are of each kind: { cat: count }, and the total. */
export function categoryCounts(a23 = "second") {
  const t = allHands(a23);
  return { counts: { ...t.counts }, total: t.total };
}

/* ---------------- the chance of winning against the other players ---------------- */

/**
 * Win chance against `opponents` players. Those who've seen their cards and stayed in hold
 * hands in the top `top` share of all hands (1 = any hand; 0.25 = only hands better than three
 * quarters of all hands); `blind` of them haven't looked, so theirs are any hand.
 *   mine: your three cards, or null if you're playing blind (your hand is unknown too)
 *   a23: the house rule for A-2-3 (see A23)
 * Exact for one opponent with known cards; otherwise a simulation of `trials` deals.
 * Returns { win, tie, equity } where equity = win + a fair share of ties.
 */
export function winChance({ mine = null, opponents = 1, blind = 0, top = 1, a23 = "second", trials = 30000, seed } = {}) {
  const t = allHands(a23);
  const floor = 1 - top; // seen opponents' hands must beat this share of all hands
  const score = (h) => evaluate(h, a23).score;
  const inRange = (h, p) => p < blind || top >= 1 || t.pct.get(score(h)) >= floor;

  if (mine && opponents === 1) {
    const me = score(mine);
    let n = 0;
    let win = 0;
    let tie = 0;
    for (const h of combinations(remaining(mine), 3)) {
      if (!inRange(h, 0)) continue;
      n++;
      const s = score(h);
      if (me > s) win++;
      else if (me === s) tie++;
    }
    return { win: win / n, tie: tie / n, equity: (win + tie / 2) / n, exact: true };
  }

  const random = rng(seed);
  const pool = remaining(mine || []);
  let win = 0;
  let tie = 0;
  let equity = 0;
  for (let k = 0; k < trials; k++) {
    let at = 0;
    const me = score(mine || draw(pool, 3, random, (at += 3) - 3));
    let best = -1;
    let level = 0; // how many opponents share the best score
    for (let p = 0; p < opponents; p++) {
      let h;
      for (let tries = 0; tries < 60; tries++) {
        h = draw(pool, 3, random, at);
        if (inRange(h, p)) break;
      }
      at += 3;
      const s = score(h);
      if (s > best) {
        best = s;
        level = 1;
      } else if (s === best) level++;
    }
    if (me > best) {
      win++;
      equity += 1;
    } else if (me === best) {
      tie++;
      equity += 1 / (level + 1);
    }
  }
  return { win: win / trials, tie: tie / trials, equity: equity / trials, exact: false };
}
