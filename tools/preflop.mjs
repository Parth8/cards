// Works out the win chance of each of the 169 Texas Hold'em starting hands against one random
// hand, by simulation, and writes js/poker/preflop.js. Slow (a minute or two); run it once.
//   node tools/preflop.mjs [trials per hand, default 60000]

import { writeFileSync } from "node:fs";
import { card, rankChar, remaining, draw, rng } from "../js/cards/deck.js";
import { evaluate } from "../js/poker/engine.js";

const TRIALS = Number(process.argv[2]) || 60000;
const random = rng(20261226);
const out = {};
const ranks = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
const name = (x, y, kind) => `${rankChar(x)}${rankChar(y)}${kind}`.replace(/10/g, "T");

for (const [i, x] of ranks.entries()) {
  for (const y of ranks.slice(i)) {
    const kinds = x === y ? [""] : ["s", "o"];
    for (const kind of kinds) {
      const hole = [card(x, 0), card(y, kind === "s" ? 0 : 1)];
      const pool = remaining(hole);
      let equity = 0;
      for (let t = 0; t < TRIALS; t++) {
        const cards = draw(pool, 7, random);
        const opp = cards.slice(0, 2);
        const board = cards.slice(2);
        const a = evaluate([...hole, ...board]).score;
        const b = evaluate([...opp, ...board]).score;
        equity += a > b ? 1 : a === b ? 0.5 : 0;
      }
      out[name(x, y, kind)] = Math.round((equity / TRIALS) * 1000) / 10;
    }
  }
}

const body = Object.entries(out)
  .map(([h, e]) => `  "${h}": ${e},`)
  .join("\n");
writeFileSync(
  new URL("../js/poker/preflop.js", import.meta.url),
  `// Win chance (%) of each Texas Hold'em starting hand against one random hand, all the way to the
// river. "s" suited, "o" offsuit. Made by tools/preflop.mjs (${TRIALS} simulated deals per hand).
export const PREFLOP = {\n${body}\n};\n`
);
console.log(Object.keys(out).length, "hands", out.AA, out.KK, out.AKs, out["72o"]);
