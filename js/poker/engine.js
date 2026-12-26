// Texas Hold'em: two cards each, five shared on the table (the board); the best five of your
// seven cards wins. Hand ranking, high to low:
//   Straight flush · Four of a kind · Full house · Flush · Straight · Three of a kind ·
//   Two pair · Pair · High card
// Pure functions only. Tested in tests/poker.test.mjs.

import { rankOf, suitOf, rankName, rankPlural, rankChar, SUIT_NAME, remaining, draw, rng } from "../cards/deck.js";
import { PREFLOP } from "./preflop.js";

export const CATEGORIES = [
  { cat: 8, name: "Straight flush", also: "five in a row, all one suit (A-K-Q-J-10 of a suit is a royal flush)", example: "5♥ 6♥ 7♥ 8♥ 9♥" },
  { cat: 7, name: "Four of a kind", also: "all four cards of one rank", example: "Q♠ Q♥ Q♦ Q♣" },
  { cat: 6, name: "Full house", also: "three of a kind and a pair", example: "8♠ 8♥ 8♦ K♣ K♥" },
  { cat: 5, name: "Flush", also: "five of one suit, not in a row", example: "2♦ 6♦ 9♦ J♦ K♦" },
  { cat: 4, name: "Straight", also: "five in a row, mixed suits (A can be high or low)", example: "6♣ 7♦ 8♠ 9♥ 10♣" },
  { cat: 3, name: "Three of a kind", also: "three of one rank", example: "7♠ 7♥ 7♦" },
  { cat: 2, name: "Two pair", also: "two different pairs", example: "J♠ J♦ 4♣ 4♥" },
  { cat: 1, name: "Pair", also: "two of one rank", example: "A♠ A♦" },
  { cat: 0, name: "High card", also: "none of the above: your highest cards count", example: "A♣ J♦ 8♠ 5♥ 2♣" },
];
export const categoryName = (cat) => CATEGORIES.find((c) => c.cat === cat).name;

const B = 15;
const KICK = [B ** 4, B ** 3, B ** 2, B, 1];
const CAT = B ** 5;

/** The highest straight in a set of ranks (bit r set for rank r; an ace also counts as 1), or 0. */
function straightTop(mask) {
  if (mask & (1 << 14)) mask |= 1 << 1;
  for (let top = 14; top >= 5; top--) {
    const need = 0b11111 << (top - 4);
    if ((mask & need) === need) return top;
  }
  return 0;
}

/**
 * Score the best five-card hand in 5–7 cards: a bigger number is a better hand, equal ties.
 * Returns { cat, score, ranks: the five ranks that count, in order }.
 */
export function evaluate(cards) {
  const counts = new Array(15).fill(0);
  const suitMask = [0, 0, 0, 0];
  const suitCount = [0, 0, 0, 0];
  let mask = 0;
  for (const c of cards) {
    const r = rankOf(c);
    const s = suitOf(c);
    counts[r]++;
    suitMask[s] |= 1 << r;
    suitCount[s]++;
    mask |= 1 << r;
  }
  const flushSuit = suitCount.findIndex((n) => n >= 5);
  if (flushSuit >= 0) {
    const sf = straightTop(suitMask[flushSuit]);
    if (sf) return make(8, [sf, sf - 1, sf - 2, sf - 3, sf - 4]);
  }
  // ranks grouped by how many of each, high to low
  const quads = [];
  const trips = [];
  const pairs = [];
  const singles = [];
  for (let r = 14; r >= 2; r--) {
    if (counts[r] === 4) quads.push(r);
    else if (counts[r] === 3) trips.push(r);
    else if (counts[r] === 2) pairs.push(r);
    else if (counts[r] === 1) singles.push(r);
  }
  if (quads.length) {
    const kicker = Math.max(...[...trips, ...pairs, ...singles, ...quads.slice(1)]);
    return make(7, [quads[0], quads[0], quads[0], quads[0], kicker]);
  }
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const pair = Math.max(trips[1] || 0, pairs[0] || 0);
    return make(6, [trips[0], trips[0], trips[0], pair, pair]);
  }
  if (flushSuit >= 0) {
    const fr = [];
    for (let r = 14; r >= 2 && fr.length < 5; r--) if (suitMask[flushSuit] & (1 << r)) fr.push(r);
    return make(5, fr);
  }
  const st = straightTop(mask);
  if (st) return make(4, [st, st - 1, st - 2, st - 3, st === 5 ? 14 : st - 4]);
  const rest = (n, ...not) => [...pairs, ...singles, ...trips].filter((r) => !not.includes(r)).sort((a, b) => b - a).slice(0, n);
  if (trips.length) return make(3, [trips[0], trips[0], trips[0], ...rest(2, trips[0])]);
  if (pairs.length >= 2) return make(2, [pairs[0], pairs[0], pairs[1], pairs[1], ...rest(1, pairs[0], pairs[1])]);
  if (pairs.length) return make(1, [pairs[0], pairs[0], ...rest(3, pairs[0])]);
  return make(0, singles.slice(0, 5));
}

function make(cat, ranks) {
  // tie-break on the distinct ranks in order of importance (the five that count)
  const key = [];
  for (const r of ranks) if (!key.includes(r) || cat === 0 || cat === 5) key.push(r);
  let score = cat * CAT;
  key.slice(0, 5).forEach((r, i) => (score += r * KICK[i]));
  return { cat, score, ranks };
}

/** "Pair of kings", "Flush, ace high", "Straight, 9 high"… */
export function describe(e, cards = []) {
  const [a, , c, d] = e.ranks;
  switch (e.cat) {
    case 8:
      return a === 14 ? "Royal flush" : `Straight flush, ${rankName(a)} high`;
    case 7:
      return `Four ${rankPlural(a)}`;
    case 6:
      return `Full house, ${rankPlural(a)} full of ${rankPlural(d)}`;
    case 5: {
      const suit = [0, 1, 2, 3].find((s) => cards.filter((x) => suitOf(x) === s).length >= 5);
      return `Flush${suit === undefined ? "" : ` (${SUIT_NAME[suit]})`}, ${rankName(a)} high`;
    }
    case 4:
      return `Straight, ${rankName(a === 5 && e.ranks[4] === 14 ? 5 : a)} high`;
    case 3:
      return `Three ${rankPlural(a)}`;
    case 2:
      return `Two pair, ${rankPlural(a)} and ${rankPlural(c)}`;
    case 1:
      return `Pair of ${rankPlural(a)}`;
    default:
      return `High card: ${rankName(a)} high`;
  }
}

/* ---------------- before the flop: the 169 starting hands ---------------- */

/** "AKs" (suited), "AKo" (offsuit) or "QQ" for two hole cards. */
export function startingHand(hole) {
  const [x, y] = hole.map(rankOf).sort((a, b) => b - a);
  if (x === y) return `${rankChar(x)}${rankChar(y)}`.replace(/10/g, "T");
  return `${rankChar(x)}${rankChar(y)}${suitOf(hole[0]) === suitOf(hole[1]) ? "s" : "o"}`.replace(/10/g, "T");
}

/** A starting hand in words: "ace-king suited", "a pair of queens". */
export function startingWords(hole) {
  const [x, y] = hole.map(rankOf).sort((a, b) => b - a);
  if (x === y) return `a pair of ${rankPlural(x)}`;
  return `${rankName(x)}-${rankName(y)} ${suitOf(hole[0]) === suitOf(hole[1]) ? "suited (same suit)" : "offsuit (different suits)"}`;
}

let order = null;
/** Starting hands from best to worst by win chance against one random hand, with combos. */
function preflopOrder() {
  if (order) return order;
  const combos = (h) => (h.length === 2 ? 6 : h.endsWith("s") ? 4 : 12);
  const list = Object.entries(PREFLOP).sort((a, b) => b[1] - a[1]);
  let above = 0;
  order = new Map();
  for (const [h] of list) {
    // share of all 1,326 starting hands this one is better than (its own combos counted as half)
    order.set(h, 1 - (above + combos(h) / 2) / 1326);
    above += combos(h);
  }
  return order;
}

/** Share of all starting hands that a starting hand beats (0–1). */
export const preflopPercentile = (hole) => preflopOrder().get(startingHand(hole));
/** Win chance of a starting hand against one random hand (0–1), from tools/preflop.mjs. */
export const preflopEquity = (hole) => PREFLOP[startingHand(hole)] / 100;

/* ---------------- draws and outs ---------------- */

/**
 * After the flop or turn: cards still to come that would improve your hand to a better kind of
 * hand, in a way that uses at least one of your own cards (not just the board improving).
 * Returns { outs: n, byHand: [{ cat, name, cards: n }], draws: ["flush draw", …] }.
 */
export function outs(hole, board) {
  if (board.length < 3 || board.length > 4) return { outs: 0, byHand: [], draws: [] };
  const now = evaluate([...hole, ...board]).cat;
  const by = new Map();
  let n = 0;
  for (const c of remaining([...hole, ...board])) {
    const mine = evaluate([...hole, ...board, c]);
    const boardOnly = evaluate([...board, c]);
    if (mine.cat > now && mine.cat > boardOnly.cat && mine.cat >= 1) {
      n++;
      by.set(mine.cat, (by.get(mine.cat) || 0) + 1);
    }
  }
  const byHand = [...by.entries()].sort((a, b) => b[0] - a[0]).map(([cat, cards]) => ({ cat, name: categoryName(cat), cards }));
  return { outs: n, byHand, draws: draws(hole, board, now) };
}

/** Named draws a beginner should know: flush draw, open-ended straight draw, gutshot. */
function draws(hole, board, now) {
  const all = [...hole, ...board];
  const out = [];
  if (now < 5) {
    for (let s = 0; s < 4; s++) {
      const n = all.filter((c) => suitOf(c) === s).length;
      if (n === 4 && hole.some((c) => suitOf(c) === s)) out.push(`flush draw (4 ${SUIT_NAME[s]}: 9 more ${SUIT_NAME[s]} make a flush)`);
    }
  }
  if (now < 4) {
    let mask = 0;
    for (const c of all) mask |= 1 << rankOf(c);
    let completing = 0;
    for (let r = 2; r <= 14; r++) if (!(mask & (1 << r)) && straightTop(mask | (1 << r))) completing++;
    if (completing >= 2) out.push("open-ended straight draw (8 cards make a straight)");
    else if (completing === 1) out.push("gutshot straight draw (4 cards make a straight)");
  }
  return out;
}

/* ---------------- the chance of winning ---------------- */

/**
 * Win chance against `opponents` players, by simulating the cards still to come and their hands.
 *   top: opponents' starting hands are in the top share of all hands (1 = any two cards)
 * Returns { win, tie, equity } where equity = win + a fair share of ties.
 */
export function winChance({ hole, board = [], opponents = 1, top = 1, trials = 20000, seed } = {}) {
  const random = rng(seed);
  const pool = remaining([...hole, ...board]);
  const floor = 1 - top;
  const order = preflopOrder();
  const inRange = (h) => top >= 1 || order.get(startingHand(h)) >= floor;
  const toCome = 5 - board.length;
  let win = 0;
  let tie = 0;
  let equity = 0;
  for (let k = 0; k < trials; k++) {
    let at = 0;
    const hands = [];
    for (let p = 0; p < opponents; p++) {
      let h;
      for (let tries = 0; tries < 60; tries++) {
        h = draw(pool, 2, random, at);
        if (inRange(h)) break;
      }
      hands.push(h);
      at += 2;
    }
    const full = toCome ? [...board, ...draw(pool, toCome, random, at)] : board;
    const me = evaluate([...hole, ...full]).score;
    let best = -1;
    let level = 0;
    for (const h of hands) {
      const s = evaluate([...h, ...full]).score;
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
  return { win: win / trials, tie: tie / trials, equity: equity / trials };
}
