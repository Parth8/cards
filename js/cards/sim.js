// What both games' win-chance sums share: soft opponent ranges, picking hands from them, and a
// simulation that keeps dealing until the answer is precise enough. Pure functions only.

/**
 * How likely a player is to still be in with a hand of strength p (the share of hands it beats,
 * 0–1), given how they've been playing. A soft edge rather than a hard cut-off: weak hands
 * sometimes stay in (a bluff, a hunch), strong ones nearly always do.
 *   range: { center, slope } (see STYLES in odds.js), or null for any hand
 */
export const weight = (range, p) => (range ? 1 / (1 + Math.exp(-(p - range.center) * range.slope)) : 1);

/**
 * Draw opponents' hands straight from their range: every possible hand is weighted once, then
 * each draw picks one in proportion to its weight, skipping any that use a card already dealt.
 * Much faster than dealing and throwing away, and exact for any range.
 *   hands: every hand an opponent could hold · weights: how likely each is (same order)
 * Returns pick(used): a hand none of whose cards are marked in `used` (a Uint8Array of 52).
 */
export function sampler(hands, weights, random) {
  const cum = new Float64Array(hands.length);
  let total = 0;
  for (let i = 0; i < hands.length; i++) cum[i] = total += weights[i];
  return (used) => {
    for (let tries = 0; tries < 2000; tries++) {
      const r = random() * total;
      let lo = 0;
      let hi = cum.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] > r) hi = mid;
        else lo = mid + 1;
      }
      const h = hands[lo];
      if (!h.some((c) => used[c])) return h;
    }
    return hands.find((h) => !h.some((c) => used[c])); // a range this deck can barely fill: take what's left
  };
}

/** Deal `n` cards from `pool` that aren't marked in `used`, marking them. */
export function dealFree(pool, n, used, random) {
  const out = [];
  while (out.length < n) {
    const c = pool[Math.floor(random() * pool.length)];
    if (!used[c]) {
      used[c] = 1;
      out.push(c);
    }
  }
  return out;
}

/**
 * Deal again and again until the win chance is known to within `precision` (one standard
 * error), or `trials` deals at most, at least `min`. `trial()` plays one deal and returns your
 * share of the pot: 1 win, 0 loss, 1/k for a k-way tie.
 * Returns { win, tie, equity, trials, se }.
 */
export function simulate(trial, { trials = 60000, precision = 0.003, min = 2000, batch = 1000 } = {}) {
  let n = 0;
  let win = 0;
  let tie = 0;
  let sum = 0;
  let sumSq = 0;
  for (;;) {
    for (let i = 0; i < batch && n < trials; i++, n++) {
      const share = trial();
      if (share === 1) win++;
      else if (share > 0) tie++;
      sum += share;
      sumSq += share * share;
    }
    const mean = sum / n;
    const se = Math.sqrt(Math.max(0, sumSq / n - mean * mean) / n);
    if (n >= trials || (n >= min && se <= precision)) return { win: win / n, tie: tie / n, equity: mean, trials: n, se, exact: false };
  }
}

/** Your share of the pot when your score is `me` and the best other score is `best`, shared by `level` players. */
export const share = (me, best, level) => (me > best ? 1 : me === best ? 1 / (level + 1) : 0);
