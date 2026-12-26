// Asks the worker (js/cards/worker.js) for a win chance. Only the newest request matters: a
// worker still busy with an older one is stopped and replaced. Where workers can't run, the
// sum is done here instead, after the screen has drawn.

import * as teenpatti from "../teenpatti/engine.js";
import * as poker from "../poker/engine.js";

let worker = null;
let busy = false;
let latest = 0;

function start() {
  try {
    return new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  } catch {
    return null;
  }
}

/** onResult(result, final) is called once or twice: a quick estimate, then the precise answer. */
export function winChance(game, args, onResult) {
  const id = ++latest;
  if (busy && worker) {
    worker.terminate();
    worker = null;
  }
  worker ||= start();
  if (!worker) {
    setTimeout(() => id === latest && onResult({ teenpatti, poker }[game].winChance(args), true), 0);
    return;
  }
  busy = true;
  worker.onmessage = ({ data }) => {
    if (data.id !== latest) return;
    if (data.final) busy = false;
    onResult(data.result, data.final);
  };
  worker.onerror = () => {
    busy = false;
    worker = null;
    if (id === latest) onResult({ teenpatti, poker }[game].winChance(args), true);
  };
  worker.postMessage({ id, game, args });
}
