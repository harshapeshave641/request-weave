'use strict';

let _original = null;

function patchFetch(weaver) {
  if (typeof globalThis.fetch !== 'function') return;
  if (_original) return;

  _original = globalThis.fetch;
  const runner    = weaver.getRunner();

  globalThis.fetch = async function (input, init = {}) {
    const url = typeof input === 'string' ? input : input?.url;

    if (!weaver.areModesActive(url)) {
      return _original(input, init);
    }

    let body = {};
    if (init.body) {
      try { body = JSON.parse(init.body); } catch { body = {}; }
    }

    const originalFn = async (req) => {
      const newInit = {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init.headers, ...req.headers },
        body:    JSON.stringify(req.body)
      };
      return _original(input, newInit);
    };

    return runner(originalFn, url, { ...init, body });
  };
}

function unpatchFetch() {
  if (_original && typeof globalThis.fetch === 'function') {
    globalThis.fetch = _original;
    _original = null;
  }
}

module.exports = { patchFetch, unpatchFetch };
