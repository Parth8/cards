// Should I put money in? The same arithmetic for both games:
//   break-even chance = amount to put in ÷ (pot + amount to put in)
//   expected value    = win chance × (pot + amount) − amount
// If your chance of winning is above the break-even chance, putting the money in pays off on
// average over many hands; below it, it loses money on average. Pure functions only.

/**
 * How the other players have been betting tells you something about their cards: someone who
 * keeps raising usually holds more than a random hand. Each style is a soft range (see weight()
 * in sim.js): hands stronger than `center` (the share of hands they beat) are likely still in,
 * weaker ones unlikely. In poker after the flop, `board` is the same idea for how well their hand
 * ranks on this board (a flush or straight draw counts as `drawAs`), and `postCenter` loosens
 * how much their starting hand still matters.
 */
export const STYLES = {
  any: { label: "Any", range: null, words: "any cards (no idea, or they're playing blind)" },
  staying: {
    label: "Staying in",
    range: { center: 0.4, slope: 14, postCenter: 0.2, board: { center: 0.45, slope: 12, drawAs: 0.7 } },
    words: "better-than-average hands, the kind people keep paying with",
  },
  raising: {
    label: "Raising",
    range: { center: 0.72, slope: 16, postCenter: 0.35, board: { center: 0.85, slope: 16, drawAs: 0.8 } },
    words: "strong hands, the kind people raise with",
  },
};

const MARGIN = 0.04; // within this of break-even, it's too close to call either way

/**
 * The advice. Returns
 *   { verdict, breakEven, ev, fair } where verdict is one of
 *   "raise" · "call" · "close" · "fold" (money to put in) or "bet" · "check" (nothing to put in),
 *   or "none" when the amounts aren't known (only the win chance can be shown).
 *   fair: your share if everyone's hand were equal, 1 ÷ players.
 */
export function decide({ equity, pot, call, opponents }) {
  const fair = 1 / (opponents + 1);
  if (!(pot >= 0) || !(call >= 0) || (pot === 0 && call === 0)) return { verdict: "none", fair };
  const strong = equity >= Math.max(0.5, 1.5 * fair);
  if (call === 0) return { verdict: strong ? "bet" : "check", breakEven: 0, ev: equity * pot, fair };
  const breakEven = call / (pot + call);
  const ev = equity * (pot + call) - call;
  let verdict;
  if (equity < breakEven - MARGIN) verdict = "fold";
  else if (equity <= breakEven + MARGIN) verdict = "close";
  else if (strong && equity >= breakEven + 0.15) verdict = "raise";
  else verdict = "call";
  return { verdict, breakEven, ev, fair };
}

/** A strength word for a hand, from the share of hands it beats (0–1). */
export function strengthWord(p) {
  if (p >= 0.95) return "Very strong";
  if (p >= 0.8) return "Strong";
  if (p >= 0.55) return "Okay";
  if (p >= 0.3) return "Weak";
  return "Very weak";
}

/** 0.6234 → "62%", 0.004 → "0.4%", 0.9996 → "99.9%" */
export function pct(x) {
  const v = x * 100;
  if (v > 0 && v < 1) return `${v.toFixed(1)}%`;
  if (v > 99 && v < 100) return `${Math.min(99.9, v).toFixed(1)}%`;
  return `${Math.round(v)}%`;
}

/** 1234.5 → "1,234.5": amounts in whatever currency the table uses (no symbol). */
export const money = (x) => (Math.round(x * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
