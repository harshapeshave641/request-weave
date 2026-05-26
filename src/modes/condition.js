'use strict';

/**
 * Condition Mode
 * Retries a request until a condition on the response is met.
 * Useful for polling, eventual consistency checks.
 */

async function runCondition(requestFn, config) {
  const maxRetries  = config?.condition?.maxRetries  ?? 5;
  const retryDelay  = config?.condition?.retryDelay  ?? 1000;
  const retryUntil  = config?.condition?.retryUntil  ?? null;

  let attempts = 0;

  while (attempts < maxRetries) {
    const result = await requestFn(attempts);
    attempts++;

    if (!retryUntil || retryUntil(result)) {
      return { result, attempts, success: true };
    }

    if (attempts < maxRetries) {
      await sleep(retryDelay);
    }
  }

  return { result: null, attempts, success: false };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { runCondition };
