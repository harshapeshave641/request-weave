'use strict';

const http  = require('http');
const https = require('https');

let _httpRequest = null;
let _httpsRequest = null;

function patchNodeHttp(weaver) {
  if (_httpRequest) return;

  const runner = weaver.getRunner();

  _httpRequest = http.request;
  _httpsRequest = https.request;

  [
    { module: http, original: _httpRequest.bind(http) },
    { module: https, original: _httpsRequest.bind(https) }
  ].forEach(({ module, original }) => {
    module.request = function (urlOrOptions, options, callback) {
      if (typeof options === 'function') {
        callback = options;
        options  = {};
      }

      const url = typeof urlOrOptions === 'string'
        ? urlOrOptions
        : `${urlOrOptions.protocol || 'http:'}//${urlOrOptions.hostname || urlOrOptions.host}${urlOrOptions.path || '/'}`;

      if (!weaver.areModesActive(url)) {
        return original(urlOrOptions, options, callback);
      }

      const method = (urlOrOptions.method || options?.method || 'GET').toUpperCase();
      const req    = original(urlOrOptions, options, callback);

      const _write = req.write.bind(req);
      const _end   = req.end.bind(req);
      let chunks   = [];

      req.write = (chunk) => { chunks.push(chunk); };

      req.end = async (chunk) => {
        if (chunk) chunks.push(chunk);

        let body = {};
        try {
          body = JSON.parse(Buffer.concat(chunks.map(c => Buffer.from(c))).toString());
        } catch { body = {}; }

        const originalFn = async (weaverReq) => {
          const serialised = JSON.stringify(weaverReq.body);
          req.setHeader('Content-Type', 'application/json');
          req.setHeader('Content-Length', Buffer.byteLength(serialised));
          _write(serialised);
          _end();
          return { ok: true };
        };

        return runner(originalFn, url, { method, body });
      };

      return req;
    };
  });
}

function unpatchNodeHttp() {
  if (_httpRequest) {
    http.request = _httpRequest;
    _httpRequest = null;
  }
  if (_httpsRequest) {
    https.request = _httpsRequest;
    _httpsRequest = null;
  }
}

module.exports = { patchNodeHttp, unpatchNodeHttp };
