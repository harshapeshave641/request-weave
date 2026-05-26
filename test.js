'use strict';

const { DEFAULTS, mergeConfig }             = require('./src/defaults');
const { Pipeline, makeRequest, applyDefault } = require('./src/pipeline');
const { runIterator }                       = require('./src/modes/iterator');
const { runParallel }                       = require('./src/modes/parallel');
const { runSequence }                       = require('./src/modes/sequence');
const { runCondition }                      = require('./src/modes/condition');
const { runRace }                           = require('./src/modes/race');
const { applyBodyChange }                   = require('./src/modes/body-change');
const { applyHeaderChange }                 = require('./src/modes/header-change');
const { diffResponses }                     = require('./src/modes/diff');
const { runAssert }                         = require('./src/modes/assert');
const { getMockResponse }                   = require('./src/modes/mock');
const weaver                                = require('./src/weaver');

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { console.log(`  ✓ ${msg}`); passed++; }
  else           { console.error(`  ✗ ${msg}`); failed++; }
}

async function run() {

  // ── Default flag ───────────────────────────────────────────────
  console.log('\n[default flag]');
  const req = makeRequest('https://api.example.com', { body: { foo: 'bar' } });
  const result = applyDefault(req);
  assert(result.body.weaverFlag === true, 'injects weaverFlag: true');
  assert(result.body.foo === 'bar',       'preserves existing body fields');

  // ── Config merge ───────────────────────────────────────────────
  console.log('\n[config merge]');
  const merged = mergeConfig(DEFAULTS, { iterator: { repeat: 5 } });
  assert(merged.iterator.repeat === 5,   'overrides iterator.repeat');
  assert(merged.delay.ms === 0,          'preserves unset defaults');

  // ── Iterator mode ──────────────────────────────────────────────
  console.log('\n[iterator mode]');
  let callCount = 0;
  await runIterator(async (i) => { callCount++; return i; }, { iterator: { repeat: 4 }, delay: { ms: 0 } });
  assert(callCount === 4, 'fires exactly N times');

  callCount = 0;
  await runIterator(async () => callCount++, { iterator: { repeat: 1 } });
  assert(callCount === 1, 'default repeat=1 fires once');

  // ── Parallel mode ──────────────────────────────────────────────
  console.log('\n[parallel mode]');
  const pResults = await runParallel(async (i) => i * 10, { parallel: { count: 3 } });
  assert(pResults.length === 3,                        'fires N parallel requests');
  assert(pResults.every((v, i) => v === i * 10),       'returns all results');

  // ── Sequence mode ─────────────────────────────────────────────
  console.log('\n[sequence mode]');
  const order = [];
  await runSequence([
    async (prev) => { order.push(1); return 'first'; },
    async (prev) => { order.push(2); assert(prev === 'first', 'receives previous result'); return 'second'; },
    async (prev) => { order.push(3); assert(prev === 'second', 'chain continues correctly'); return 'third'; }
  ]);
  assert(JSON.stringify(order) === '[1,2,3]', 'executes in order');

  // ── Condition mode ─────────────────────────────────────────────
  console.log('\n[condition mode]');
  let attempts = 0;
  const condResult = await runCondition(
    async (i) => { attempts++; return { status: i >= 2 ? 200 : 503 }; },
    { condition: { retryUntil: (r) => r.status === 200, maxRetries: 5, retryDelay: 0 } }
  );
  assert(condResult.success,       'succeeds when condition met');
  assert(condResult.attempts === 3,'retries correct number of times');

  const failResult = await runCondition(
    async () => ({ status: 503 }),
    { condition: { retryUntil: (r) => r.status === 200, maxRetries: 3, retryDelay: 0 } }
  );
  assert(!failResult.success, 'fails after maxRetries exhausted');

  // ── Race mode ─────────────────────────────────────────────────
  console.log('\n[race mode]');
  const raceResult = await runRace([
    () => new Promise(r => setTimeout(() => r('slow'), 50)),
    () => Promise.resolve('fast'),
  ]);
  assert(raceResult === 'fast', 'returns first to resolve');

  // ── Body change mode ──────────────────────────────────────────
  console.log('\n[body change mode]');
  const b0 = applyBodyChange({}, { idx: 'increment', id: 'uuid', val: 'random:10:20', env: ['a','b','c'] }, 0);
  const b1 = applyBodyChange({}, { idx: 'increment', env: ['a','b','c'] }, 1);
  const b2 = applyBodyChange({}, { ts: 'timestamp' }, 0);
  assert(b0.idx === 0,                          'increment starts at 0');
  assert(b1.idx === 1,                          'increment increases with i');
  assert(typeof b0.id === 'string' && b0.id.length > 0, 'uuid generates string');
  assert(b0.val >= 10 && b0.val <= 20,          'random:min:max in range');
  assert(b0.env === 'a',                        'array cycles from index 0');
  assert(b1.env === 'b',                        'array cycles to index 1');
  assert(typeof b2.ts === 'number',             'timestamp is a number');

  // ── Header change mode ────────────────────────────────────────
  console.log('\n[header change mode]');
  const h0 = applyHeaderChange({}, { 'x-tenant': ['acme','globex','initech'] }, 0);
  const h1 = applyHeaderChange({}, { 'x-tenant': ['acme','globex','initech'] }, 1);
  assert(h0['x-tenant'] === 'acme',   'header cycles correctly at 0');
  assert(h1['x-tenant'] === 'globex', 'header cycles correctly at 1');

  // ── Diff mode ─────────────────────────────────────────────────
  console.log('\n[diff mode]');
  const diffs = diffResponses([
    { status: 200, count: 5 },
    { status: 200, count: 6 },
    { status: 200, count: 5 }
  ]);
  assert(diffs.length === 1,                        'detects changed iteration');
  assert(diffs[0].diffs[0].path === 'count',        'identifies changed field');
  assert(diffs[0].diffs[0].before === 5,            'before value correct');
  assert(diffs[0].diffs[0].after  === 6,            'after value correct');

  const noDiffs = diffResponses([{ a: 1 }, { a: 1 }]);
  assert(noDiffs.length === 0, 'no diffs when identical');

  // ── Assert mode ───────────────────────────────────────────────
  console.log('\n[assert mode]');
  const ok = runAssert({ status: 200 }, { assert: { enabled: true, strict: false, shape: (r) => r.status === 200 } });
  assert(ok.passed, 'passes when shape matches');

  const fail = runAssert({ status: 500 }, { assert: { enabled: true, strict: false, shape: (r) => r.status === 200 } });
  assert(!fail.passed, 'fails when shape does not match');

  let threw = false;
  try {
    runAssert({ status: 500 }, { assert: { enabled: true, strict: true, shape: (r) => r.status === 200 } });
  } catch { threw = true; }
  assert(threw, 'throws in strict mode on failure');

  // ── Mock & Advanced matching mode ─────────────────────────────
  console.log('\n[mock & advanced matching mode]');
  const runner = weaver.getRunner();

  // 1. Test basic mock
  weaver.reset();
  weaver.mock('api.example.com/data', { status: 200, body: { success: true } });
  weaver.activate();
  const res1 = await runner(async () => ({ status: 500 }), 'https://api.example.com/data', {});
  assert(res1.status === 200 && res1.body.success === true, 'runner resolves basic mock');

  // 2. Test routing parameters (wildcards)
  weaver.reset();
  weaver.mock('api.example.com/users/:id/profile', (req) => {
    return { status: 200, body: { id: req.params.id, name: 'Alice' } };
  });
  weaver.activate();
  const res2 = await runner(async () => ({ status: 500 }), 'https://api.example.com/users/99/profile', {});
  assert(res2.status === 200 && res2.body.id === '99', 'matching resolves path parameter :id');

  // 3. Test matching on method
  weaver.reset();
  weaver.mock({ path: 'api.example.com/posts', method: 'POST' }, { status: 201, body: { created: true } });
  weaver.activate();
  const res3 = await runner(async () => ({ status: 500 }), 'https://api.example.com/posts', { method: 'POST' });
  const res3Fail = await runner(async () => ({ status: 404 }), 'https://api.example.com/posts', { method: 'GET' });
  assert(res3.status === 201 && res3Fail.status === 404, 'matching differentiates between GET and POST');

  // 4. Test query parameter matching
  weaver.reset();
  weaver.mock({ path: 'api.example.com/search', query: { q: 'weaver' } }, { status: 200, body: { items: [1] } });
  weaver.activate();
  const res4 = await runner(async () => ({ status: 404 }), 'https://api.example.com/search?q=weaver', {});
  const res4Fail = await runner(async () => ({ status: 404 }), 'https://api.example.com/search?q=other', {});
  assert(res4.status === 200 && res4Fail.status === 404, 'matching resolves query parameters strictly');

  // 5. Test functional mock callback with request body
  weaver.reset();
  weaver.mock('api.example.com/submit', (req) => {
    return { status: 200, body: { echo: req.body.data } };
  });
  weaver.activate();
  const res5 = await runner(async () => ({ status: 500 }), 'https://api.example.com/submit', { body: { data: 'test-payload' } });
  assert(res5.status === 200 && res5.body.echo === 'test-payload', 'functional mocks access request body');

  // 6. Test Spying history API
  weaver.reset();
  weaver.mock('api.example.com/data', { status: 200 });
  weaver.activate();
  await runner(async () => {}, 'https://api.example.com/data', { method: 'POST', body: { send: 'data' } });
  await runner(async () => {}, 'https://api.example.com/data', { method: 'GET' });
  
  const postSpies = weaver.history.get({ method: 'POST' });
  const allSpies = weaver.history.get();
  assert(allSpies.length === 2, 'spying history records all intercepted requests');
  assert(postSpies.length === 1 && postSpies[0].body.send === 'data', 'spying filters and retrieves exact request payloads');

  // ── Stateful Mocking (Scenarios) ───────────────────────────────
  console.log('\n[stateful scenarios]');
  weaver.reset();
  weaver.mock('api.example.com/poll', [
    { status: 200, body: { state: 'PENDING' } },
    { status: 200, body: { state: 'PROCESSING' } },
    { status: 200, body: { state: 'SUCCESS' } }
  ]);
  weaver.activate();
  const step1 = await runner(async () => {}, 'https://api.example.com/poll', {});
  const step2 = await runner(async () => {}, 'https://api.example.com/poll', {});
  const step3 = await runner(async () => {}, 'https://api.example.com/poll', {});
  const step4 = await runner(async () => {}, 'https://api.example.com/poll', {});
  assert(step1.body.state === 'PENDING', 'stateful mock returned first element');
  assert(step2.body.state === 'PROCESSING', 'stateful mock cycled to second element');
  assert(step3.body.state === 'SUCCESS', 'stateful mock cycled to third element');
  assert(step4.body.state === 'SUCCESS', 'stateful mock falls back to final element on overrun');

  // ── Network Error Simulation ──────────────────────────────────
  console.log('\n[network error simulation]');
  weaver.reset();
  weaver.mock('api.example.com/timeout', { simulate: 'timeout' });
  weaver.mock('api.example.com/cors-fail', { simulate: 'cors' });
  weaver.mock('api.example.com/hangup', { simulate: 'network' });
  weaver.activate();
  
  let timeoutThrew = false;
  try {
    await runner(async () => {}, 'https://api.example.com/timeout', {});
  } catch (e) {
    timeoutThrew = e.message.includes('timeout');
  }
  assert(timeoutThrew, 'simulates connection timeout correctly');

  let corsThrew = false;
  try {
    await runner(async () => {}, 'https://api.example.com/cors-fail', {});
  } catch (e) {
    corsThrew = e instanceof TypeError && e.message.includes('CORS');
  }
  assert(corsThrew, 'simulates CORS restriction error correctly');

  let hangupThrew = false;
  try {
    await runner(async () => {}, 'https://api.example.com/hangup', {});
  } catch (e) {
    hangupThrew = e.message.includes('hang up');
  }
  assert(hangupThrew, 'simulates socket hangup correctly');

  // ── HAR File Import ───────────────────────────────────────────
  console.log('\n[har file import]');
  weaver.reset();
  const harContent = {
    log: {
      entries: [
        {
          request: {
            method: 'POST',
            url: 'https://api.har-test.com/v1/orders',
            queryString: [{ name: 'auth', value: '1' }]
          },
          response: {
            status: 201,
            headers: [{ name: 'Content-Type', value: 'application/json' }],
            content: { text: '{"id":12345}' }
          }
        }
      ]
    }
  };
  weaver.loadHar(harContent);
  weaver.activate();
  const harRes = await runner(async () => ({ status: 500 }), 'https://api.har-test.com/v1/orders?auth=1', { method: 'POST' });
  assert(harRes.status === 201 && harRes.body.id === 12345, 'loads mocks successfully from HAR logs');

  // ── Async Context Safety (AsyncLocalStorage) ─────────────────
  console.log('\n[async context safety]');
  weaver.reset();
  weaver.activate();

  let firstThreadResult;
  let secondThreadResult;

  // Run two concurrent async tasks with isolated contexts
  await Promise.all([
    weaver.runWithContext(async () => {
      weaver.mock('api.thread.com/data', { status: 200, body: { thread: 1 } });
      await new Promise(r => setTimeout(r, 20)); // yield loop
      const res = await runner(async () => {}, 'https://api.thread.com/data', {});
      firstThreadResult = res.body.thread;
    }),
    weaver.runWithContext(async () => {
      weaver.mock('api.thread.com/data', { status: 200, body: { thread: 2 } });
      await new Promise(r => setTimeout(r, 10)); // yield loop
      const res = await runner(async () => {}, 'https://api.thread.com/data', {});
      secondThreadResult = res.body.thread;
    })
  ]);

  assert(firstThreadResult === 1, 'thread 1 mock isolated correctly');
  assert(secondThreadResult === 2, 'thread 2 mock isolated correctly');

  // Verify that parent/fallback mocks still work when not in context
  weaver.reset();
  weaver.mock('api.thread.com/data', { status: 200, body: { thread: 'fallback' } });
  const fallbackRes = await runner(async () => {}, 'https://api.thread.com/data', {});
  assert(fallbackRes.body.thread === 'fallback', 'main context/fallback mocks function correctly');

  weaver.deactivate();

  // ── Summary ───────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(40)}`);
  console.log(`${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
}

run().catch(err => { console.error(err); process.exit(1); });
