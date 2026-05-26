'use strict';

/**
 * Race Mode
 * Fire N requests simultaneously, resolve with first success.
 * Useful for redundant endpoints, fallback strategies.
 */

async function runRace(requestFns) {
  return Promise.race(requestFns.map((fn, i) => fn(i)));
}

module.exports = { runRace };
