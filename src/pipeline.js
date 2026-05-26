'use strict';

const DEFAULT_FLAG = { weaverFlag: true };

class Pipeline {
  constructor() {
    this._global = [];
    this._routes = [];
  }

  // weaver.use((req) => { ... }) — global
  // weaver.use('/api/orders', (req) => { ... }) — per route
  use(routeOrFn, fn) {
    if (typeof routeOrFn === 'function') {
      this._global.push(routeOrFn);
    } else if (typeof routeOrFn === 'string' && typeof fn === 'function') {
      this._routes.push({ pattern: routeOrFn, fn });
    } else {
      throw new Error('weaver.use() expects (fn) or (route, fn)');
    }
  }

  async run(request) {
    // Run global plugins
    for (const fn of this._global) {
      request = (await fn(request)) || request;
    }

    // Run matching per-route plugins
    for (const { pattern, fn } of this._routes) {
      if (request.url && request.url.includes(pattern)) {
        request = (await fn(request)) || request;
      }
    }

    return request;
  }

  hasPlugins() {
    return this._global.length > 0 || this._routes.length > 0;
  }
}

// Normalised request object passed through pipeline
function makeRequest(url, options = {}) {
  return {
    url,
    method: (options.method || 'GET').toUpperCase(),
    headers: options.headers || {},
    body: options.body || {}
  };
}

// If no plugins registered, inject default bool flag
function applyDefault(request) {
  if (typeof request.body === 'object' && request.body !== null) {
    Object.assign(request.body, DEFAULT_FLAG);
  }
  return request;
}

module.exports = { Pipeline, makeRequest, applyDefault };
