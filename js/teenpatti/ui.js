// Teen Patti's pieces of the screen: which cards to pick, what your hand is called and how
// strong it is, the words for the advice, and the hand rankings to learn from. The shared
// screen (js/app.js) uses these through the same interface as poker's.

import { h } from "../core/dom.js";
import { evaluate, percentile, categoryCounts, CATEGORIES, A23 } from "./engine.js";
import { strengthWord, pct, money } from "../cards/odds.js";

/** One line on what this kind of hand means, to learn strong from weak while playing. */
const LESSON = {
  6: "The best hand in Teen Patti. Three of a kind comes up about once in 425 deals.",
  5: "Second only to a trail. Three in a row in one suit: about once in 460 deals.",
  4: "Three in a row: rare (3% of hands) and strong. Beats any colour, pair or high card.",
  3: "All one suit: only 5% of hands. Beats every pair and high card.",
  2: "A pair beats every high-card hand, and three out of four hands are just a high card. A good hand, and the higher the pair, the better.",
  1: "No pair, colour or sequence: most hands (74%) are like this. Only the high cards count: ace high is the best of them, and anything below king high is weak.",
};

function hand({ cards: { you }, blind, rules }) {
  if (blind) return { title: "Playing blind", tag: "Cards unseen", note: "You haven't looked, so nobody knows your hand, you included. Blind players put in half the stake: the win chance below is for an unknown hand." };
  const e = evaluate(you, rules.a23);
  const p = percentile(e.score, rules.a23);
  const cat = CATEGORIES.find((c) => c.cat === e.cat);
  return {
    title: e.name,
    tag: cat.name,
    weak: e.cat === 1,
    strength: strengthWord(p),
    beats: `Beats ${pct(p)} of all hands`,
    note: LESSON[e.cat],
  };
}

function learn({ rules }) {
  const { counts, total } = categoryCounts(rules.a23);
  return [
    h("p", { class: "lead", text: "Highest first. Three cards each; the best hand wins. Suits never break a tie." }),
    h(
      "ol",
      { class: "ranking" },
      CATEGORIES.map((c) =>
        h("li", {}, h("div", { class: "rk-head" }, h("b", { text: c.name }), h("span", { class: "odds", text: `${pct(counts[c.cat] / total)} of hands` })), h("span", { class: "rk-ex", text: c.example }), h("small", { text: cap(c.also) }))
      )
    ),
    h("p", { class: "note", text: `Sequences: ${A23[rules.a23].words}; otherwise the highest card decides (K-Q-J down to 4-3-2). Tables differ on A-2-3: set yours in the ⋯ menu.` }),
    h("p", { class: "note", text: "Equal hands: in a pair, the third card decides; otherwise compare the highest card, then the next." }),
  ];
}

const cap = (t) => t[0].toUpperCase() + t.slice(1);

export default {
  id: "teenpatti",
  label: "Teen Patti",
  groups: () => [{ id: "you", label: "Your cards", size: 3 }],
  canBlind: true,
  maxPlayers: 7,
  callLabel: "To stay in",
  callHint: "chaal",
  ready: (cards, blind) => blind || cards.you.length === 3,
  hint: (cards) => (cards.you.length ? `${3 - cards.you.length} more card${cards.you.length === 2 ? "" : "s"}` : "Pick your 3 cards: a rank, then a suit"),
  hand,
  ladder: CATEGORIES.map((c) => c.name),
  simArgs: ({ cards, blind, opponents, blindOpp, range, rules }) => ({ mine: blind ? null : cards.you, opponents, blind: blindOpp, range, a23: rules.a23 }),
  /** How much, when it says raise: a raise in Teen Patti doubles the chaal. */
  size: (verdict, pot, call) => (verdict === "raise" && call > 0 ? `to ${money(call * 2)}` : ""),
  /**
   * One more round of everyone paying: blind players pay half a seen player's chaal. `stake`
   * is your own: a seen chaal if you've seen your cards, a blind stake if you're blind.
   */
  roundAmount: ({ blind, opponents, blindOpp }, stake) => {
    const seenChaal = blind ? stake * 2 : stake;
    return (blind ? stake : seenChaal) + (opponents - blindOpp) * seenChaal + blindOpp * (seenChaal / 2);
  },
  houseRules: (rules, change) => [
    h("p", { class: "sheet-label", text: "A-2-3 sequence (house rule)" }),
    h(
      "div",
      { class: "seg small", role: "radiogroup", "aria-label": "Where A-2-3 ranks" },
      Object.entries(A23).map(([id, r]) =>
        h(
          "button",
          {
            type: "button",
            role: "radio",
            "aria-checked": String(rules.a23 === id),
            on: {
              click: (e) => {
                change({ a23: id });
                for (const b of e.currentTarget.parentElement.children) b.setAttribute("aria-checked", String(b === e.currentTarget));
              },
            },
          },
          r.label
        )
      )
    ),
  ],
  words: { raise: "Raise", call: "Stay in", close: "Close call", fold: "Pack", bet: "Stay in", check: "Stay in" },
  wordsLong: { raise: "Raise (bet more than the chaal)", call: "Stay in (pay the chaal)", fold: "Pack (fold)", close: "Close: staying in about breaks even" },
  tip: ({ opponents, verdict }) =>
    opponents === 1 && (verdict === "raise" || verdict === "call") ? "Only one player left: you can also ask for a show and settle it now." : "",
  learnTitle: "Teen Patti hands",
  learn,
};
