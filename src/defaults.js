'use strict';

const DEFAULTS = {
  mock: null, // e.g. { status: 200, headers: {}, body: {} }

  inject: {
    body: {},
    headers: {}
  },

  iterator: {
    repeat: 1,
    jitter: false,
    exponential: false
  },

  delay: {
    ms: 0
  },

  parallel: {
    count: 1,
    staggerMs: 0
  },

  sequence: {
    routes: []
  },

  condition: {
    maxRetries: 5,
    retryDelay: 1000,
    backoff: 'fixed',
    retryUntil: null
  },

  race: {
    count: 2,
    randomDelay: false
  },

  bodyChange: {
    fields: {}
  },

  headerChange: {
    fields: {}
  },

  diff: {
    enabled: false,
    compareHeaders: true
  },

  assert: {
    enabled: false,
    strict: false,
    shape: null,
    invariantChecks: []
  }
};

function mergeConfig(base, override) {
  const result = { ...base };

  for (const key of Object.keys(override || {})) {
    if (
      typeof override[key] === 'object' &&
      override[key] !== null &&
      !Array.isArray(override[key]) &&
      typeof base[key] === 'object' &&
      base[key] !== null
    ) {
      result[key] = mergeConfig(base[key], override[key]);
    } else {
      result[key] = override[key];
    }
  }

  return result;
}

module.exports = {
  DEFAULTS,
  mergeConfig
};