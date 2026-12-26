// Cards: one quiet screen. Pick your cards, say how many are playing and how, enter the pot and
// the stake, and it shows your chance of winning and whether putting the money in pays.
// The games' own pieces are in js/teenpatti/ and js/poker/; the shared maths in js/cards/.

import { $, h, btn } from "./core/dom.js";
import { openSheet, closeSheet, initSheets } from "./core/sheet.js";
import * as store from "./core/store.js";
import { createPicker } from "./cards/picker.js";
import { winChance } from "./cards/calc.js";
import { decide, STYLES, pct, money } from "./cards/odds.js";
import teenpatti from "./teenpatti/ui.js";
import poker from "./poker/ui.js";
import { installSheet } from "./screens/install.js";
import { installWay, installPlace, onInstallChange } from "./core/install.js";

const GAMES = { teenpatti, poker };

const state = {
  game: GAMES[store.read(store.KEYS.game)] ? store.read(store.KEYS.game) : "teenpatti",
  blind: false, // you're playing blind (Teen Patti)
  opponents: 2,
  blindOpp: 0, // of the others, how many are playing blind (Teen Patti)
  style: "any",
  rules: { a23: "second", ...store.read(store.KEYS.rules, {}) },
  sim: null, // { key, result, final }
};
const ui = () => GAMES[state.game];

/** Everything a game needs to know about the table right now. */
const ctx = () => ({
  cards: picker.cards(),
  blind: state.blind,
  opponents: state.opponents,
  blindOpp: ui().canBlind ? Math.min(state.blindOpp, state.opponents) : 0,
  range: STYLES[state.style].range,
  rules: state.rules,
});
const simKey = (c) => JSON.stringify([state.game, ui().simArgs(c)]);

/* ---------------- the picker and the inputs ---------------- */

const picker = createPicker({ groups: ui().groups(), onChange: () => update() });
$("#slots").replaceWith(Object.assign(picker.slots, { id: "slots" }));
$("#keypad").append(picker.keypad);

function loadTable() {
  const saved = store.read(store.KEYS.table, {})[state.game] || {};
  state.opponents = Math.min(ui().maxPlayers, Math.max(1, saved.players || 2));
  state.blindOpp = Math.min(state.opponents, Math.max(0, saved.blindOpp || 0));
  state.style = STYLES[saved.style] ? saved.style : "any";
  $("#call").value = saved.stake || ""; // the stake usually stays the same hand to hand
}
function saveTable() {
  const all = store.read(store.KEYS.table, {});
  all[state.game] = { players: state.opponents, blindOpp: state.blindOpp, style: state.style, stake: $("#call").value };
  store.write(store.KEYS.table, all);
}

function setGame(game) {
  state.game = game;
  state.blind = false;
  store.write(store.KEYS.game, game);
  loadTable();
  picker.setGroups(ui().groups());
  drawControls();
  update();
}

function drawControls() {
  for (const b of $("#game").children) b.setAttribute("aria-checked", String(b.dataset.game === state.game));
  $("#blind").hidden = !ui().canBlind;
  $("#blind").setAttribute("aria-pressed", String(state.blind));
  $("#players").textContent = String(state.opponents);
  $("#fewer").disabled = state.opponents <= 1;
  $("#more").disabled = state.opponents >= ui().maxPlayers;
  $("#blind-row").hidden = !ui().canBlind;
  $("#blind-opp").textContent = String(state.blindOpp);
  $("#bfewer").disabled = state.blindOpp <= 0;
  $("#bmore").disabled = state.blindOpp >= state.opponents;
  $("#style-label").textContent = ui().canBlind ? "How the seen players are playing" : "How they're playing";
  drawRound();
  $("#call-label").textContent = ui().callLabel;
  $("#call").placeholder = ui().callHint;
  $("#style").replaceChildren(
    ...Object.entries(STYLES).map(([id, s]) =>
      h("button", { type: "button", role: "radio", "aria-checked": String(state.style === id), on: { click: () => ((state.style = id), saveTable(), drawControls(), update()) } }, s.label)
    )
  );
}

const amount = (el) => {
  const v = el.value.replace(/[^\d.]/g, "");
  return v === "" ? NaN : Number(v);
};

/** "+ a round": what one more round of everyone paying adds to the pot. */
function drawRound() {
  const call = amount($("#call"));
  const add = call > 0 ? ui().roundAmount(ctx(), call) : 0;
  $("#round").hidden = !add;
  $("#round").textContent = `+${money(add)}`;
  $("#round").title = `Add a round: everyone pays the stake (${money(add)})`;
  $("#round").dataset.add = String(add);
}

/* ---------------- working it out ---------------- */

let timer = null;

/** Something changed: show what's known at once, and start the win-chance sum. */
function update() {
  const c = ctx();
  render();
  if (!ui().ready(c.cards, state.blind)) return;
  const args = ui().simArgs(c);
  const key = simKey(c);
  if (state.sim && state.sim.key === key) return; // only the money changed: no need to deal again
  state.sim = { key, result: null, final: false };
  clearTimeout(timer);
  timer = setTimeout(() => {
    winChance(state.game, args, (result, final) => {
      if (state.sim.key !== key) return;
      Object.assign(state.sim, { result, final });
      render();
    });
  }, 60);
}

function render() {
  const c = ctx();
  const cards = c.cards;
  const box = $("#result");
  drawRound();
  if (!ui().ready(cards, state.blind)) {
    box.className = "panel result empty";
    box.replaceChildren(
      h("p", { class: "hint", text: ui().hint(cards) }),
      h("ol", { class: "ladder", "aria-label": "Hands, best first" }, ui().ladder.map((name) => h("li", { text: name })))
    );
    return;
  }
  const hand = ui().hand(c);
  const sim = state.sim && state.sim.key === simKey(c) ? state.sim : null;
  const result = sim && sim.result;
  const pot = amount($("#pot"));
  const call = amount($("#call"));
  let d = result ? decide({ equity: result.equity, pot: pot || 0, call: call || 0, opponents: state.opponents }) : null;
  if (d && isNaN(pot) && isNaN(call)) d = { ...d, verdict: "none" };
  const against = `${state.opponents} player${state.opponents === 1 ? "" : "s"}`;
  const lines = [].concat(hand.beats || []);
  if (result && result.headsUp !== undefined) lines.push(`One-on-one with a seen player: ${pct(result.headsUp)}`);

  box.className = `panel result${d ? ` v-${d.verdict}` : ""}`;
  box.replaceChildren(
    ...[
      h(
        "div",
        { class: "r-top" },
        h("b", { class: "r-title", text: hand.title }),
        h("span", { class: `tag${hand.weak ? " weak" : ""}`, text: hand.tag }),
        hand.strength ? h("span", { class: "tag soft", text: hand.strength }) : null
      ),
      lines.length ? h("div", { class: "r-lines" }, lines.map((t) => h("p", { text: t }))) : null,
      h(
        "div",
        { class: "r-main" },
        h("span", { class: "r-num", text: result ? `${sim.final ? "" : "≈"}${pct(result.equity)}` : "…" }),
        h("span", { class: "r-sub" }, "chance to win against ", h("b", { text: against }), state.style === "any" ? "" : `, ${STYLES[state.style].label.toLowerCase()}`)
      ),
      meter(result ? result.equity : 0, d),
      advice(d, result, pot, call, hand, cards),
    ].filter(Boolean)
  );
}

/** Your chance as a bar, with a mark where it starts to pay: one glance says which side you're on. */
function meter(equity, d) {
  const mark = d && d.breakEven > 0 ? d.breakEven : null;
  return h(
    "div",
    { class: "meter", "aria-hidden": "true" },
    h("i", { style: `width:${(equity * 100).toFixed(1)}%` }),
    mark !== null ? h("b", { style: `left:${(mark * 100).toFixed(1)}%` }) : null
  );
}

/** The verdict row (with the "Why?" button at its end), and a line of detail under it. */
function advice(d, result, pot, call, hand, cards) {
  const why = btn("Why?", () => whySheet(cards, hand, result, d, pot, call), "why");
  if (!d) return h("div", { class: "r-advice" }, h("span", { class: "r-wait", text: "Working it out…" }), why);
  if (d.verdict === "none") return h("div", { class: "r-advice" }, h("span", { class: "r-wait", text: "Add the pot and the stake to see if it pays" }), why);
  const g = ui();
  const size = g.size ? g.size(d.verdict, pot || 0, call || 0) : "";
  const detail =
    d.verdict === "bet" || d.verdict === "check"
      ? `Nothing to put in${d.verdict === "bet" ? ": you're likely ahead" : ""}`
      : `Needs ${pct(d.breakEven)} to break even · ${d.ev >= 0 ? "+" : "−"}${money(Math.abs(d.ev))} on average`;
  const tip = g.tip({ ...ctx(), verdict: d.verdict, equity: result.equity });
  return h(
    "div",
    { class: "r-verdict" },
    h("div", { class: "r-advice" }, h("span", { class: "dot", "aria-hidden": "true" }), h("b", { class: "r-word", text: g.words[d.verdict] }), size ? h("span", { class: "r-size", text: size }) : null, why),
    h("p", { class: "r-detail", text: detail }),
    tip ? h("p", { class: "r-detail", text: tip }) : null
  );
}

/* ---------------- sheets ---------------- */

function whySheet(cards, hand, result, d, pot, call) {
  const g = ui();
  const parts = [];
  parts.push(h("h3", { text: hand.title }), h("p", { text: [...[].concat(hand.beats || []).map((b) => `${b}.`), hand.note].filter(Boolean).join(" ") }));
  if (result) {
    parts.push(
      h("h3", { text: "Chance to win" }),
      h(
        "p",
        {},
        `About ${pct(result.equity)} against ${state.opponents} other player${state.opponents === 1 ? "" : "s"}`,
        ctx().blindOpp ? ` (${ctx().blindOpp} playing blind, holding any cards; the rest holding ${STYLES[state.style].words}). ` : ` holding ${STYLES[state.style].words}. `,
        result.exact ? "Worked out exactly from every hand they could hold." : "Worked out by dealing the rest of the cards thousands of times.",
        result.tie > 0.005 ? ` That includes ${pct(result.tie)} of ties (the pot is split).` : ""
      ),
      h("p", { class: "note", text: `With everyone's cards equal you'd win ${pct(1 / (state.opponents + 1))}: 1 in ${state.opponents + 1}.` })
    );
  }
  if (d && d.verdict !== "none" && d.breakEven > 0) {
    parts.push(
      h("h3", { text: "Does it pay?" }),
      h("p", {}, `You put in ${money(call)} to win a pot of ${money(pot)} (plus your ${money(call)} back). That pays if you win more often than ${money(call)} ÷ ${money(pot + call)} = `, h("b", { text: pct(d.breakEven) }), ` of the time. You win about ${pct(result.equity)}.`),
      h("p", {}, `On average, each time: ${pct(result.equity)} × ${money(pot + call)} − ${money(call)} = `, h("b", { text: `${d.ev >= 0 ? "+" : "−"}${money(Math.abs(d.ev))}` }), "."),
      h("p", { class: "note", text: `${g.wordsLong[d.verdict] || g.words[d.verdict]}. This counts this bet only: more betting later changes the sums, so recheck each round.` })
    );
  }
  parts.push(h("p", { class: "note", text: "Odds are averages over many hands: a good bet can still lose this one. Only play with money you can afford to lose." }));
  openSheet("Why", ...parts);
}

function learnSheet() {
  openSheet(ui().learnTitle, ...ui().learn(ctx()));
}

function menuSheet() {
  const light = document.documentElement.dataset.theme === "light";
  openSheet(
    "Cards",
    ...(ui().houseRules
      ? ui().houseRules(state.rules, (rules) => {
          state.rules = { ...state.rules, ...rules };
          store.write(store.KEYS.rules, state.rules);
          update();
        })
      : []),
    btn(light ? "Dark theme" : "Light theme", () => {
      setTheme(!light);
      closeSheet();
    }),
    installWay() ? btn(installPlace === "home" ? "Add to home screen" : "Install the app", installSheet) : null,
    btn("How it works", aboutSheet)
  );
}

function aboutSheet() {
  openSheet(
    "How it works",
    h("p", { text: "Your chance to win is worked out from your cards against every hand the others could hold, for the cards still unseen. One opponent in Teen Patti, or on the turn or river in Hold'em, is exact; otherwise the rest of the deck is dealt until the answer is within about half a percent." }),
    h("p", { text: "How they're playing shapes their hands, with a soft edge (people bluff now and then): Staying in leans to better-than-average hands, Raising to strong ones. In Hold'em after the flop it's mostly whether the board hit them: a pair or better, or a draw. Blind players in Teen Patti hold any hand." }),
    h("p", { text: "Does it pay: if your chance of winning is above the stake ÷ (pot + stake), putting the money in wins on average. Below it, folding keeps your money." }),
    h("p", { class: "note", text: "Teen Patti: standard rules (A-K-Q highest sequence, then A-2-3). Variations like Muflis or jokers aren't covered. Nothing you enter leaves this phone." })
  );
}

function setTheme(light) {
  store.writeText(store.KEYS.theme, light ? "light" : null);
  if (light) document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f4f4f2" : "#0e0f10");
}

/* ---------------- wiring ---------------- */

initSheets();
$("#game").addEventListener("click", (e) => {
  const b = e.target.closest("[data-game]");
  if (b && b.dataset.game !== state.game) setGame(b.dataset.game);
});
$("#fewer").addEventListener("click", () => {
  state.opponents = Math.max(1, state.opponents - 1);
  state.blindOpp = Math.min(state.blindOpp, state.opponents);
  saveTable();
  drawControls();
  update();
});
$("#more").addEventListener("click", () => ((state.opponents = Math.min(ui().maxPlayers, state.opponents + 1)), saveTable(), drawControls(), update()));
$("#blind").addEventListener("click", () => {
  state.blind = !state.blind;
  picker.hide("you", state.blind);
  drawControls();
  update();
});
$("#bfewer").addEventListener("click", () => ((state.blindOpp = Math.max(0, state.blindOpp - 1)), saveTable(), drawControls(), update()));
$("#bmore").addEventListener("click", () => ((state.blindOpp = Math.min(state.opponents, state.blindOpp + 1)), saveTable(), drawControls(), update()));
$("#new").addEventListener("click", () => {
  $("#pot").value = ""; // a new hand: new cards and a new pot; the stake and the table stay
  picker.clear();
});
$("#round").addEventListener("click", () => {
  $("#pot").value = money((amount($("#pot")) || 0) + Number($("#round").dataset.add)).replace(/,/g, "");
  render();
});
$("#pot").addEventListener("input", render);
$("#call").addEventListener("input", () => (saveTable(), render()));
$("#learn").addEventListener("click", learnSheet);
$("#menu").addEventListener("click", menuSheet);
onInstallChange(() => {});

loadTable();
picker.setGroups(ui().groups());
drawControls();
update();

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
