'use strict';

const { Pipeline } = require('./pipeline');
const { patchAll, unpatchAll } = require('./intercept');
const { ConfigManager } = require('./core/config');
const { RequestRunner } = require('./core/runner');
const { RequestSpy } = require('./core/spy');
const { ScenarioTracker } = require('./core/scenario');
const { storage } = require('./core/storage');
const { loadHar } = require('./core/har');
const { runSequence } = require('./modes/sequence');
const { runRace } = require('./modes/race');

class Weaver {
  constructor() {
    this._pipeline = new Pipeline();
    this._configManager = new ConfigManager();
    this._spy = new RequestSpy();
    this._runner = new RequestRunner(this._pipeline, this._configManager, this._spy);
    this._activated = false;
    
    // Expose the spy history directly as a public API
    this.history = this._spy;
  }

  config(routeOrCfg, cfg) {
    this._configManager.config(routeOrCfg, cfg);
    return this;
  }

  // Convenience helper to set up a mock response directly.
  // Supports string, object matchers, and static objects or functional mock responses.
  mock(routeOrMatcher, mockConfigOrHandler) {
    this._configManager.config(routeOrMatcher, { mock: mockConfigOrHandler });
    return this;
  }

  // Loads mocking rules from a HAR JSON string or path
  loadHar(harPathOrContent) {
    loadHar(harPathOrContent, this);
    return this;
  }

  // Runs a callback function within an isolated AsyncLocalStorage context
  runWithContext(callback) {
    const store = {
      mocks: [],
      history: [],
      scenarios: new ScenarioTracker()
    };
    return storage.run(store, callback);
  }

  use(routeOrFn, fn) {
    this._pipeline.use(routeOrFn, fn);
    return this;
  }

  reset() {
    this._configManager.reset();
    this._spy.clear();
  }

  areModesActive(url) {
    return this._activated;
  }

  getRunner() {
    return this._runner.runWithModes.bind(this._runner);
  }

  activate() {
    if (this._activated) return;
    patchAll(this);
    this._activated = true;
  }

  deactivate() {
    if (!this._activated) return;
    unpatchAll();
    this._activated = false;
  }

  sequence(requestFns) {
    return runSequence(requestFns);
  }

  race(requestFns) {
    return runRace(requestFns);
  }
}

module.exports = new Weaver();
