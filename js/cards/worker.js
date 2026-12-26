// Runs the win-chance sums off the main thread, so tapping cards never stutters. Each request
// gets a quick estimate first, then the precise answer (dealt until it's within about 0.3%).
// Teen Patti also answers "and against just one of them?", for a show or a side show.

import * as teenpatti from "../teenpatti/engine.js";
import * as poker from "../poker/engine.js";

const ENGINES = { teenpatti, poker };

self.onmessage = ({ data: { id, game, args } }) => {
  const E = ENGINES[game];
  const quick = E.winChance({ ...args, trials: 2500, precision: 0 });
  self.postMessage({ id, result: quick, final: !!quick.exact && !needsHeadsUp(game, args) });
  if (quick.exact && !needsHeadsUp(game, args)) return;
  const result = quick.exact ? quick : E.winChance({ ...args, trials: 80000, precision: 0.003 });
  if (needsHeadsUp(game, args)) result.headsUp = teenpatti.winChance({ ...args, opponents: 1, blind: 0 }).equity;
  self.postMessage({ id, result, final: true });
};

/** Against several players, with your cards known and someone who's seen theirs. */
const needsHeadsUp = (game, args) => game === "teenpatti" && args.mine && args.opponents > 1 && args.blind < args.opponents;
