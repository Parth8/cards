// Picking cards with two taps: a rank, then a suit (either order). The card goes in the
// highlighted slot and the highlight moves on. Tap a filled slot to change that card, or ⌫ to
// take back the last one. Cards already picked can't be picked twice (their keys go grey).
//
//   const picker = createPicker({ groups: [{ id: "you", label: "Your cards", size: 3 }], onChange })
//   picker.slots / picker.keypad: elements to place on the page · picker.cards(): { you: [...] }

import { h } from "../core/dom.js";
import { RANKS, SUITS, card, rankOf, suitOf, rankChar, SUIT_SYMBOL, SUIT_NAME, isRed, longName } from "./deck.js";

export function createPicker({ groups, onChange }) {
  const state = { groups: [], cards: {}, active: null, rank: null, suit: null };
  const slots = h("div", { class: "slots" });
  const keypad = h("div", { class: "keypad", role: "group", "aria-label": "Pick a card: a rank and a suit" });

  const all = () => state.groups.flatMap((g) => state.cards[g.id].map((c, i) => ({ g: g.id, i, c })));
  const used = (c) => all().some((s) => s.c === c && !(state.active && s.g === state.active.g && s.i === state.active.i));
  const firstEmpty = () => all().find((s) => s.c === null && !state.groups.find((g) => g.id === s.g).hidden) || null;

  function place(c) {
    const { g, i } = state.active;
    state.cards[g][i] = c;
    state.rank = state.suit = null;
    const next = firstEmpty();
    state.active = next ? { g: next.g, i: next.i } : null;
    draw();
    onChange(cards());
  }

  function pickRank(r) {
    if (!state.active) return;
    state.rank = state.rank === r ? null : r;
    if (state.rank !== null && state.suit !== null) return place(card(state.rank, state.suit));
    draw();
  }

  function pickSuit(s) {
    if (!state.active) return;
    state.suit = state.suit === s ? null : s;
    if (state.rank !== null && state.suit !== null) return place(card(state.rank, state.suit));
    draw();
  }

  /** ⌫: take back the card before the highlighted slot (or the last one picked). */
  function back() {
    const filled = all().filter((x) => x.c !== null && !state.groups.find((g) => g.id === x.g).hidden);
    const order = all();
    const at = state.active ? order.findIndex((x) => x.g === state.active.g && x.i === state.active.i) : order.length;
    const prev = filled.filter((x) => order.indexOf(x) < at).pop() || filled.pop();
    if (!prev) return;
    state.cards[prev.g][prev.i] = null;
    state.active = { g: prev.g, i: prev.i };
    state.rank = state.suit = null;
    draw();
    onChange(cards());
  }

  function tapSlot(g, i) {
    const had = state.cards[g][i];
    state.active = { g, i };
    state.rank = state.suit = null;
    if (had !== null) {
      state.cards[g][i] = null; // change this card: pick it again
      onChange(cards());
    }
    draw();
  }

  const face = (c) =>
    h("span", { class: `face${isRed(c) ? " red" : ""}` }, h("b", { text: rankChar(rankOf(c)) }), h("i", { text: SUIT_SYMBOL[suitOf(c)] }));

  function draw() {
    slots.replaceChildren(
      ...state.groups
        .filter((g) => !g.hidden)
        .map((g) =>
          h(
            "div",
            { class: `slot-group ${g.id}` },
            g.heading ? h("span", { class: "label", text: g.heading }) : null,
            h(
              "div",
              { class: "slot-row" },
              state.cards[g.id].map((c, i) => {
                const on = state.active && state.active.g === g.id && state.active.i === i;
                const caption = g.captions?.[i];
                return h(
                  "button",
                  {
                    type: "button",
                    class: `slot${c === null ? " empty" : ""}${on ? " active" : ""}`,
                    "aria-label": c === null ? `${g.label} ${i + 1}: empty${on ? ", picking now" : ""}` : `${g.label} ${i + 1}: ${longName(c)}. Tap to change`,
                    on: { click: () => tapSlot(g.id, i) },
                  },
                  c === null ? h("span", { class: "plus", text: caption || "" }) : face(c)
                );
              })
            )
          )
        )
    );
    const ranks = RANKS.map((r) => {
      const gone = SUITS.every((s) => used(card(r, s))) || (state.suit !== null && used(card(r, state.suit)));
      return h(
        "button",
        { type: "button", class: `key rank${state.rank === r ? " on" : ""}`, disabled: !state.active || gone, "aria-pressed": String(state.rank === r), on: { click: () => pickRank(r) } },
        rankChar(r)
      );
    });
    const suits = SUITS.map((s) => {
      const gone = RANKS.every((r) => used(card(r, s))) || (state.rank !== null && used(card(state.rank, s)));
      return h(
        "button",
        {
          type: "button",
          class: `key suit${s === 1 || s === 2 ? " red" : ""}${state.suit === s ? " on" : ""}`,
          disabled: !state.active || gone,
          "aria-pressed": String(state.suit === s),
          "aria-label": SUIT_NAME[s],
          on: { click: () => pickSuit(s) },
        },
        SUIT_SYMBOL[s]
      );
    });
    const anyCard = all().some((x) => x.c !== null);
    const backKey = h("button", { type: "button", class: "key back", "aria-label": "Take back the last card", disabled: !anyCard, on: { click: back } }, "⌫");
    keypad.replaceChildren(h("div", { class: "keys ranks" }, ranks, backKey), h("div", { class: "keys suits" }, suits));
    keypad.classList.toggle("done", !state.active);
  }

  /** The cards picked so far, per group (only filled slots). */
  function cards() {
    return Object.fromEntries(state.groups.map((g) => [g.id, state.cards[g.id].filter((c) => c !== null)]));
  }

  /** New slot groups (switching game), keeping nothing. */
  function setGroups(next) {
    state.groups = next;
    state.cards = Object.fromEntries(next.map((g) => [g.id, new Array(g.size).fill(null)]));
    state.rank = state.suit = null;
    const first = firstEmpty();
    state.active = first ? { g: first.g, i: first.i } : null;
    draw();
  }

  /** Show or hide a group (Teen Patti's own cards when playing blind). */
  function hide(id, hidden) {
    state.groups = state.groups.map((g) => (g.id === id ? { ...g, hidden } : g));
    if (state.active && state.groups.find((g) => g.id === state.active.g).hidden) state.active = null;
    if (!state.active) {
      const first = firstEmpty();
      state.active = first ? { g: first.g, i: first.i } : null;
    }
    draw();
  }

  function clear() {
    setGroups(state.groups);
    onChange(cards());
  }

  setGroups(groups);
  return { slots, keypad, cards, clear, setGroups, hide };
}
