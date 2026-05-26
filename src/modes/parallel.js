'use strict';

/**
 * Parallel Mode
 * Fire N requests simultaneously, collect all results.
 */

async function runParallel(requestFn, config) {
  const count = config?.parallel?.count ?? 1;
  const promises = Array.from({ length: count }, (_, i) => requestFn(i));
  return Promise.all(promises);
}

module.exports = { runParallel };
