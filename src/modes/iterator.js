'use strict';

/**
 * Iterator Mode
 * Repeats the same request N times.
 * Default: 1 (no-op)
 */

async function runIterator(requestFn, config) {
  const repeat = config?.iterator?.repeat ?? 1;
  const delayMs = config?.delay?.ms ?? 0;

  const results = [];

  for (let i = 0; i < repeat; i++) {
    const result = await requestFn(i);
    results.push(result);

    if (delayMs > 0 && i < repeat - 1) {
      await sleep(delayMs);
    }
  }

  return results;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { runIterator };
