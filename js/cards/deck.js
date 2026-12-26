// A standard 52-card deck, shared by both games. A card is a number 0–51:
//   rank = 2 + floor(card / 4)   (2 … 14, where 11 J, 12 Q, 13 K, 14 A)
//   suit = card % 4              (0 ♠ spades, 1 ♥ hearts, 2 ♦ diamonds, 3 ♣ clubs)
// Pure functions only. Tested in tests/deck.test.mjs.

export const RANKS = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]; // high to low, as the picker shows them
export const SUITS = [0, 1, 2, 3];

export const rankOf = (c) => 2 + (c >> 2);
export const suitOf = (c) => c & 3;
export const card = (rank, suit) => (rank - 2) * 4 + suit;

const RANK_CHAR = { 14: "A", 13: "K", 12: "Q", 11: "J", 10: "10" };
const RANK_NAME = { 14: "ace", 13: "king", 12: "queen", 11: "jack" };
const RANK_PLURAL = { 6: "sixes" };
export const SUIT_SYMBOL = ["♠", "♥", "♦", "♣"];
export const SUIT_NAME = ["spades", "hearts", "diamonds", "clubs"];
export const isRed = (c) => suitOf(c) === 1 || suitOf(c) === 2;

/** "A", "10", "7" */
export const rankChar = (r) => RANK_CHAR[r] || String(r);
/** "ace", "ten"…: for sentences */
export const rankName = (r) => RANK_NAME[r] || ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][r];
/** "aces", "sixes", "sevens" */
export const rankPlural = (r) => RANK_PLURAL[r] || `${rankName(r)}s`;
/** "A♠" */
export const label = (c) => `${rankChar(rankOf(c))}${SUIT_SYMBOL[suitOf(c)]}`;
/** "ace of spades" */
export const longName = (c) => `${rankName(rankOf(c))} of ${SUIT_NAME[suitOf(c)]}`;

/** "As", "Td", "10h", "7c" → a card (for tests and tools). */
export function parse(text) {
  const m = /^(10|[2-9TJQKA])([shdc])$/i.exec(String(text).trim());
  if (!m) throw new Error(`not a card: ${text}`);
  const r = { T: 10, 10: 10, J: 11, Q: 12, K: 13, A: 14 }[m[1].toUpperCase()] || Number(m[1]);
  return card(r, "shdc".indexOf(m[2].toLowerCase()));
}
export const parseAll = (text) => text.trim().split(/\s+/).filter(Boolean).map(parse);

/** Every card not in `used`. */
export function remaining(used) {
  const out = [];
  for (let c = 0; c < 52; c++) if (!used.includes(c)) out.push(c);
  return out;
}

/**
 * A small, fast random number generator (xorshift), so simulations can be repeated in tests.
 * Returns a function giving a float in [0, 1).
 */
export function rng(seed = (Math.random() * 2 ** 32) >>> 0 || 1) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

/** Move `n` random cards of `pool` to its front (a partial shuffle) and return them. */
export function draw(pool, n, random, from = 0) {
  for (let i = from; i < from + n; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    const t = pool[i];
    pool[i] = pool[j];
    pool[j] = t;
  }
  return pool.slice(from, from + n);
}

/** Every k-card combination of `list` (only for small cases: tests and exact tables). */
export function* combinations(list, k, start = 0, picked = []) {
  if (picked.length === k) {
    yield picked.slice();
    return;
  }
  for (let i = start; i <= list.length - (k - picked.length); i++) {
    picked.push(list[i]);
    yield* combinations(list, k, i + 1, picked);
    picked.pop();
  }
}
