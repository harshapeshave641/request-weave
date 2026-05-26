'use strict';

const { storage } = require('../core/storage');
const { ScenarioTracker } = require('../core/scenario');

const globalScenarioTracker = new ScenarioTracker();

/**
 * Mock Mode
 * Returns a configured mock response instead of executing the request.
 * Supports static objects, functional callback handlers, and stateful array sequences.
 */
function getMockResponse(request, config, mockId) {
  if (!config?.mock) return null;

  let mock = config.mock;
  
  // Handle stateful response sequences
  if (Array.isArray(mock)) {
    const store = storage.getStore();
    const tracker = (store && store.scenarios) ? store.scenarios : globalScenarioTracker;
    const routeKey = mockId || request.url;
    const index = tracker.next(routeKey);
    mock = mock[index] || mock[mock.length - 1];
  }

  // Handle dynamic function callbacks
  if (typeof mock === 'function') {
    mock = mock(request);
  }

  if (!mock) return null;

  return {
    status: mock.status ?? 200,
    headers: mock.headers ?? { 'Content-Type': 'application/json' },
    body: mock.body ?? {},
    simulate: mock.simulate || null
  };
}

module.exports = { getMockResponse };
