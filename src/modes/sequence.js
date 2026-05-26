'use strict';

/**
 * Sequence Mode
 * Fire requests in order — each waits for the previous to complete.
 * Next request in chain receives previous response as context.
 */

async function runSequence(requestFns) {
  const results = [];
  let previousResult = null;

  for (const fn of requestFns) {
    const result = await fn(previousResult);
    results.push(result);
    previousResult = result;
  }

  return results;
}

module.exports = { runSequence };
