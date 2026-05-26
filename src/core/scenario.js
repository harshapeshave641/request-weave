'use strict';

class ScenarioTracker {
  constructor() {
    this.counts = new Map();
  }
  next(routeId) {
    const count = this.counts.get(routeId) || 0;
    this.counts.set(routeId, count + 1);
    return count;
  }
  reset() {
    this.counts.clear();
  }
}

module.exports = { ScenarioTracker };
