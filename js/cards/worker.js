// Runs the win-chance simulations off the main thread, so tapping cards never stutters.
// Each request gets a quick estimate first (a tenth of the deals), then the precise answer.

import * as teenpatti from "../teenpatti/engine.js";
import * as poker from "../poker/engine.js";

const ENGINES = { teenpatti, poker };

self.onmessage = ({ data: { id, game, args } }) => {
  const E = ENGINES[game];
  const quick = E.winChance({ ...args, trials: Math.max(500, Math.round(args.trials / 10)) });
  self.postMessage({ id, result: quick, final: !!quick.exact });
  if (!quick.exact) self.postMessage({ id, result: E.winChance(args), final: true });
};
