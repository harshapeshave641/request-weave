'use strict';

/**
 * Assert Mode
 * Validates response against an expected shape or predicate.
 * Fails loudly in strict mode, warns in non-strict.
 */

function runAssert(response, config) {
  if (!config?.assert?.enabled) return { passed: true };

  const shape  = config?.assert?.shape  ?? null;
  const strict = config?.assert?.strict ?? false;

  if (!shape) return { passed: true };

  let passed = false;
  let reason = null;

  try {
    passed = shape(response);
  } catch (err) {
    passed = false;
    reason = err.message;
  }

  if (!passed) {
    const msg = `[weaver:assert] Response did not match expected shape.${reason ? ` Reason: ${reason}` : ''}`;
    if (strict) throw new Error(msg);
  }

  return { passed, reason };
}

module.exports = { runAssert };
