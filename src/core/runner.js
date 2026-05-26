'use strict';

const { makeRequest, applyDefault } = require('../pipeline');
const { runIterator } = require('../modes/iterator');
const { runParallel } = require('../modes/parallel');
const { runCondition } = require('../modes/condition');
const { applyBodyChange } = require('../modes/body-change');
const { applyHeaderChange } = require('../modes/header-change');
const { diffResponses } = require('../modes/diff');
const { runAssert } = require('../modes/assert');
const { getMockResponse } = require('../modes/mock');

class RequestRunner {
  constructor(pipeline, configManager, spy) {
    this.pipeline = pipeline;
    this.configManager = configManager;
    this.spy = spy;
  }

  async executeRequest(originalFn, url, options, index) {
    const method = (options.method || 'GET').toUpperCase();
    const { cfg, params, query, mockId } = this.configManager.resolveConfig(url, method);

    let req = makeRequest(url, options);
    req.method = method;
    req.params = params;
    req.query = query;

    if (this.pipeline.hasPlugins()) {
      req = await this.pipeline.run(req);
    } else {
      req = applyDefault(req);
    }

    const bodyFields = cfg?.bodyChange?.fields ?? {};
    if (Object.keys(bodyFields).length > 0) {
      req.body = applyBodyChange(req.body, bodyFields, index);
    }

    const headerFields = cfg?.headerChange?.fields ?? {};
    if (Object.keys(headerFields).length > 0) {
      req.headers = applyHeaderChange(req.headers, headerFields, index);
    }

    if (this.spy) {
      this.spy.record(req);
    }

    const mockRes = getMockResponse(req, cfg, mockId);
    if (mockRes) {
      if (mockRes.simulate) {
        if (mockRes.simulate === 'timeout') {
          throw new Error('Connection timeout');
        }
        if (mockRes.simulate === 'cors') {
          throw new TypeError('Failed to fetch (CORS error)');
        }
        if (mockRes.simulate === 'network') {
          throw new Error('socket hang up');
        }
      }
      return mockRes;
    }

    const response = await originalFn(req);

    runAssert(response, cfg);

    return response;
  }

  async runWithModes(originalFn, url, options) {
    const method = (options.method || 'GET').toUpperCase();
    const { cfg } = this.configManager.resolveConfig(url, method);
    const requestFn = (i) => this.executeRequest(originalFn, url, options, i ?? 0);

    if ((cfg?.parallel?.count ?? 1) > 1) {
      const results = await runParallel(requestFn, cfg);
      if (cfg?.diff?.enabled) {
        const diffs = diffResponses(results);
        console.warn('[Weaver Diff Results]:', diffs);
      }
      return results;
    }

    if (cfg?.condition?.retryUntil) {
      return runCondition(requestFn, cfg);
    }

    if ((cfg?.iterator?.repeat ?? 1) > 1) {
      const results = await runIterator(requestFn, cfg);
      if (cfg?.diff?.enabled) {
        const diffs = diffResponses(results);
        console.warn('[Weaver Diff Results]:', diffs);
      }
      return results;
    }

    return requestFn(0);
  }
}

module.exports = { RequestRunner };
