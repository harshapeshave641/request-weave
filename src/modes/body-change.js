'use strict';

const { v4: uuidv4 } = require('crypto');

/**
 * Body Change Mode
 * Mutates body fields dynamically per iteration.
 *
 * Strategies:
 *   'increment'       — 0, 1, 2, 3...
 *   'uuid'            — fresh UUID each time
 *   'timestamp'       — current unix ms
 *   'random:min:max'  — random number in range
 *   ['a','b','c']     — cycle through array
 *   (i) => value      — custom function
 */

function resolveStrategy(strategy, index) {
  if (typeof strategy === 'function') {
    return strategy(index);
  }

  if (Array.isArray(strategy)) {
    return strategy[index % strategy.length];
  }

  if (strategy === 'increment') {
    return index;
  }

  if (strategy === 'uuid') {
    return generateUUID();
  }

  if (strategy === 'timestamp') {
    return Date.now();
  }

  if (typeof strategy === 'string' && strategy.startsWith('random:')) {
    const [, min, max] = strategy.split(':').map(Number);
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // static value
  return strategy;
}

function applyBodyChange(body, fields, index) {
  const mutated = { ...body };
  for (const [field, strategy] of Object.entries(fields)) {
    mutated[field] = resolveStrategy(strategy, index);
  }
  return mutated;
}

function generateUUID() {
  // crypto.randomUUID available Node 14.17+
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

module.exports = { applyBodyChange, resolveStrategy };
