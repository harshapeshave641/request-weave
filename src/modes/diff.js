'use strict';

/**
 * Diff Mode
 * Compares responses across iterations and surfaces changes.
 * Useful for detecting non-deterministic APIs or subtle regressions.
 */

function diffObjects(a, b, path = '') {
  const diffs = [];

  const allKeys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);

  for (const key of allKeys) {
    const fullPath = path ? `${path}.${key}` : key;
    const valA = a?.[key];
    const valB = b?.[key];

    if (typeof valA === 'object' && typeof valB === 'object' && valA !== null && valB !== null) {
      diffs.push(...diffObjects(valA, valB, fullPath));
    } else if (valA !== valB) {
      diffs.push({ path: fullPath, before: valA, after: valB });
    }
  }

  return diffs;
}

function diffResponses(responses) {
  if (!responses || responses.length < 2) return [];

  const report = [];
  const baseline = responses[0];

  for (let i = 1; i < responses.length; i++) {
    const diffs = diffObjects(baseline, responses[i]);
    if (diffs.length > 0) {
      report.push({ iteration: i, diffs });
    }
  }

  return report;
}

module.exports = { diffResponses, diffObjects };
