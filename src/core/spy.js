'use strict';

const { storage } = require('./storage');

class RequestSpy {
  constructor() {
    this._history = [];
  }

  get _store() {
    const store = storage.getStore();
    if (store) {
      if (!store.history) store.history = [];
      return store.history;
    }
    return this._history;
  }

  record(request) {
    this._store.push({
      method: request.method || 'GET',
      url: request.url,
      body: request.body,
      headers: request.headers,
      query: request.query || {},
      params: request.params || {},
      timestamp: Date.now()
    });
  }

  get(filter = {}) {
    return this._store.filter(item => {
      if (filter.method && item.method.toUpperCase() !== filter.method.toUpperCase()) return false;
      if (filter.path && !item.url.includes(filter.path)) return false;
      return true;
    });
  }

  clear() {
    const store = storage.getStore();
    if (store) {
      store.history = [];
    } else {
      this._history = [];
    }
  }
}

module.exports = { RequestSpy };
