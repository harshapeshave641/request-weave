'use strict';
const { DEFAULTS, mergeConfig } = require('../defaults');
const { storage } = require('./storage');

function pathToRegexp(path) {
  const keys = [];
  const cleanPath = path.replace(/^\/|\/$/g, '');
  
  const pattern = cleanPath.replace(/:([a-zA-Z0-9_]+)/g, (_, key) => {
    keys.push(key);
    return '([^/]+)';
  });
  
  return {
    regexp: new RegExp(`^${pattern}$`),
    keys
  };
}

class ConfigManager {
  constructor() {
    this._globalCfg = mergeConfig(DEFAULTS, {});
    this._mocks = []; // Fallback global mocks
  }

  get _mocksStore() {
    const store = storage.getStore();
    if (store) {
      if (!store.mocks) store.mocks = [];
      return store.mocks;
    }
    return this._mocks;
  }

  config(routeOrCfg, cfg) {
    if (typeof routeOrCfg === 'string' || (typeof routeOrCfg === 'object' && routeOrCfg !== null && (routeOrCfg.path || routeOrCfg.url))) {
      const matcher = typeof routeOrCfg === 'string' ? { path: routeOrCfg } : routeOrCfg;
      this._mocksStore.push({ matcher, config: cfg, id: Math.random().toString(36).substr(2, 9) });
    } else {
      this._globalCfg = mergeConfig(this._globalCfg, routeOrCfg);
    }
  }

  resolveConfig(url, method = 'GET') {
    let cfg = this._globalCfg;
    
    let pathname = url || '';
    let query = {};
    if (pathname.includes('?')) {
      const parts = pathname.split('?');
      pathname = parts[0];
      const searchParams = new URLSearchParams(parts[1]);
      for (const [key, value] of searchParams.entries()) {
        query[key] = value;
      }
    }

    let matchedParams = {};
    let matchedMock = null;
    let matchedMockId = null;

    for (const item of this._mocksStore) {
      const { matcher, config, id } = item;
      
      if (matcher.method && matcher.method.toUpperCase() !== method.toUpperCase()) {
        continue;
      }

      const targetPath = matcher.path || matcher.url;
      if (targetPath) {
        const cleanTarget = targetPath.replace(/^https?:\/\//, '').replace(/\/$/, '');
        const cleanUrl = pathname.replace(/^https?:\/\//, '').replace(/\/$/, '');

        const hasDomain = cleanTarget.includes('.') && (!cleanTarget.includes('/') || cleanTarget.indexOf('.') < cleanTarget.indexOf('/'));
        
        let matchSubject = cleanUrl;
        if (!hasDomain) {
          try {
            const parsedUrl = new URL(url.includes('://') ? url : `http://${url}`);
            matchSubject = parsedUrl.pathname.replace(/^\/|\/$/g, '');
          } catch {
            matchSubject = cleanUrl;
          }
        } else {
          matchSubject = cleanUrl;
        }

        const normalizedTarget = cleanTarget.replace(/^\/|\/$/g, '');
        const { regexp, keys } = pathToRegexp(normalizedTarget);
        const match = matchSubject.match(regexp);
        
        if (!match) {
          if (!cleanTarget.includes(':') && matchSubject.includes(cleanTarget)) {
            // substring match fallback
          } else {
            continue;
          }
        } else {
          keys.forEach((key, index) => {
            matchedParams[key] = match[index + 1];
          });
        }
      }

      if (matcher.query) {
        let queryMatches = true;
        for (const [qKey, qVal] of Object.entries(matcher.query)) {
          if (query[qKey] !== String(qVal)) {
            queryMatches = false;
            break;
          }
        }
        if (!queryMatches) continue;
      }

      matchedMock = config;
      matchedMockId = id;
      break;
    }

    if (matchedMock) {
      cfg = mergeConfig(cfg, matchedMock);
    }

    return { cfg, params: matchedParams, query, mockId: matchedMockId };
  }

  reset() {
    const store = storage.getStore();
    if (store) {
      store.mocks = [];
    } else {
      this._mocks = [];
    }
    this._globalCfg = mergeConfig(DEFAULTS, {});
  }

  getGlobalConfig() {
    return this._globalCfg;
  }
}

module.exports = { ConfigManager };
