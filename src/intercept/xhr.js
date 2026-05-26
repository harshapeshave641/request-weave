'use strict';

let _open = null;
let _send = null;

function patchXHR(weaver) {
  if (typeof XMLHttpRequest === 'undefined') return;
  if (_open) return;

  _open = XMLHttpRequest.prototype.open;
  _send = XMLHttpRequest.prototype.send;
  const runner = weaver.getRunner();

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this._weaverMeta = { method, url };
    return _open.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = async function (body) {
    const { method, url } = this._weaverMeta || {};
    if (!weaver.areModesActive(url)) {
      return _send.call(this, body);
    }

    let parsed = {};
    try { parsed = JSON.parse(body); } catch { parsed = {}; }

    const self = this;

    const originalFn = async (req) => {
      self.setRequestHeader('Content-Type', 'application/json');
      return new Promise((resolve, reject) => {
        self.addEventListener('load',  () => resolve(self.response));
        self.addEventListener('error', reject);
        _send.call(self, JSON.stringify(req.body));
      });
    };

    return runner(originalFn, url, { method, body: parsed });
  };
}

function unpatchXHR() {
  if (_open && _send && typeof XMLHttpRequest !== 'undefined') {
    XMLHttpRequest.prototype.open = _open;
    XMLHttpRequest.prototype.send = _send;
    _open = null;
    _send = null;
  }
}

module.exports = { patchXHR, unpatchXHR };
