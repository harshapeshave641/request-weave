'use strict';

const { resolveStrategy } = require('./body-change');

/**
 * Header Change Mode
 * Mutates headers dynamically per iteration.
 * Same strategies as body-change.
 */

function applyHeaderChange(headers, fields, index) {
  const mutated = { ...headers };
  for (const [field, strategy] of Object.entries(fields)) {
    mutated[field] = String(resolveStrategy(strategy, index));
  }
  return mutated;
}

module.exports = { applyHeaderChange };
