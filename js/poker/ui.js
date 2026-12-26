// Texas Hold'em's pieces of the screen: your two cards and the table's five, what you're
// holding (or drawing to), the words for the advice, and the hand rankings. The shared screen
// (js/app.js) uses these through the same interface as Teen Patti's.

import { h } from "../core/dom.js";
import { evaluate, describe, startingWords, preflopPercentile, outs, handStrength, CATEGORIES } from "./engine.js";
import { strengthWord, pct, money } from "../cards/odds.js";

/** How often each hand turns up in seven cards (yours and the board's): a standard table. */
const HOW_OFTEN = { 8: 0.000311, 7: 0.00168, 6: 0.026, 5: 0.0303, 4: 0.0462, 3: 0.0483, 2: 0.235, 1: 0.438, 0: 0.174 };

const LESSON = {
  0: "No pair yet. On its own a high card rarely wins against more than one player.",
  1: "One pair is the most common hand. A pair using your own high card is decent; a pair only on the table is shared by everyone.",
  2: "Two pair is a good hand, best when both pairs use your own cards.",
  3: "Three of a kind is strong. Watch for straights and flushes on the table.",
  4: "A straight beats three of a kind and below.",
  5: "A flush beats any straight. Watch for a pair on the table (a full house is possible).",
  6: "A full house is very strong: only four of a kind and straight flushes beat it.",
  7: "Four of a kind almost never loses.",
  8: "The best hand there is.",
};

const caption = ["Flop", "Flop", "Flop", "Turn", "River"];

function hand({ cards: { you, board } }) {
  if (!board.length) {
    const p = preflopPercentile(you);
    const words = startingWords(you);
    return {
      title: words[0].toUpperCase() + words.slice(1),
      tag: "Before the flop",
      strength: strengthWord(p),
      beats: `Better than ${pct(p)} of starting hands`,
      note: p >= 0.85 ? "A strong start: worth playing from any seat." : p >= 0.6 ? "Playable, especially with few players in." : "A weak start: usually best folded unless it's cheap to see the flop.",
    };
  }
  const all = [...you, ...board];
  const e = evaluate(all);
  const tableOnly = board.length >= 5 ? evaluate(board) : null;
  const o = outs(you, board);
  const extra = [];
  if (tableOnly && tableOnly.score === e.score) extra.push("Your best hand is all on the table: everyone shares it.");
  if (o.draws.length) extra.push(`Drawing: ${o.draws.join("; ")}.`);
  const now = handStrength(you, board);
  const beats = [`Beats ${pct(now)} of all hands right now`];
  if (o.outs) {
    const toCome = 5 - board.length;
    const unseen = 52 - 2 - board.length;
    const miss = toCome === 2 ? ((unseen - o.outs) * (unseen - o.outs - 1)) / (unseen * (unseen - 1)) : (unseen - o.outs) / unseen;
    const by = Math.round((1 - miss) * 100); // exact chance one of them comes (quick rule: outs × 4 on the flop, × 2 on the turn)
    extra.push(`${o.outs} card${o.outs === 1 ? "" : "s"} improve${o.outs === 1 ? "s" : ""} you (${o.byHand.map((x) => `${x.name.toLowerCase()} ${x.cards}`).join(", ")}): ${by}% chance one comes by the river. Quick rule: outs × ${toCome === 2 ? 4 : 2} = ${o.outs * (toCome === 2 ? 4 : 2)}%.`);
    const name = o.draws.length ? o.draws[0].split(" (")[0] : "Can improve";
    beats.push(`${name[0].toUpperCase()}${name.slice(1)} · ${o.outs} outs, ${by}% by the river`);
  }
  return { title: describe(e, all), tag: CATEGORIES.find((c) => c.cat === e.cat).name, weak: e.cat === 0, strength: strengthWord(now), beats, note: [LESSON[e.cat], ...extra].join(" ") };
}

function learn() {
  return [
    h("p", { class: "lead", text: "Highest first. Your best five cards out of your two and the table's five." }),
    h(
      "ol",
      { class: "ranking" },
      CATEGORIES.map((c) =>
        h("li", {}, h("div", { class: "rk-head" }, h("b", { text: c.name }), h("span", { class: "odds", text: `${pct(HOW_OFTEN[c.cat])} of deals` })), h("span", { class: "rk-ex", text: c.example }), h("small", { text: c.also[0].toUpperCase() + c.also.slice(1) }))
      )
    ),
    h("p", { class: "note", text: "Outs: cards still to come that improve your hand. A quick estimate of hitting by the river: outs × 4% on the flop, outs × 2% on the turn." }),
  ];
}

export default {
  id: "poker",
  label: "Hold'em",
  groups: () => [
    { id: "you", label: "Your cards", size: 2 },
    { id: "board", label: "Table", heading: "Table", size: 5, captions: caption },
  ],
  canBlind: false,
  maxPlayers: 8,
  callLabel: "To call",
  callHint: "0 if you can check",
  ready: (cards) => cards.you.length === 2 && [0, 3, 4, 5].includes(cards.board.length),
  hint: (cards) =>
    cards.you.length < 2 ? (cards.you.length ? "1 more card" : "Pick your 2 cards: a rank, then a suit") : "The flop is 3 cards: add all three",
  hand,
  ladder: CATEGORIES.map((c) => c.name),
  simArgs: ({ cards, opponents, range }) => ({ hole: cards.you, board: cards.board, opponents, range }),
  /** How much: a bet of about 60% of the pot; a raise to about three times the bet. */
  size: (verdict, pot, call) => (verdict === "bet" && pot > 0 ? `about ${money(Math.round(pot * 0.6))}` : verdict === "raise" && call > 0 ? `to about ${money(call * 3)}` : ""),
  /** One more round of everyone calling the same amount. */
  roundAmount: ({ opponents }, stake) => stake * (opponents + 1),
  words: { raise: "Raise", call: "Call", close: "Close call", fold: "Fold", bet: "Bet", check: "Check" },
  wordsLong: { raise: "Raise", call: "Call", fold: "Fold", close: "Close: calling about breaks even", bet: "Bet: you're likely ahead", check: "Check: no need to put money in" },
  tip: () => "",
  learnTitle: "Poker hands (Texas Hold'em)",
  learn,
};
