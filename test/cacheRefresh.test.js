import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coalesceRefresh, startCacheRefresh } from '../services/cacheRefresh.js';

test('concurrent refreshes share a single upstream request', async () => {
  let calls = 0;
  let resolve;
  const refresh = coalesceRefresh(() => {
    calls++;
    return new Promise(done => { resolve = done; });
  });
  const first = refresh();
  assert.equal(refresh(), first);
  await Promise.resolve();
  assert.equal(calls, 1);
  resolve('ok');
  assert.equal(await first, 'ok');
  const second = refresh();
  await Promise.resolve();
  assert.equal(calls, 2);
  resolve('new');
  assert.equal(await second, 'new');
});

test('failed refresh releases the guard for retry', async () => {
  let calls = 0;
  const refresh = coalesceRefresh(() => {
    if (++calls === 1) throw new Error('upstream unavailable');
    return 'ok';
  });
  await assert.rejects(refresh(), /upstream unavailable/);
  assert.equal(await refresh(), 'ok');
});

test('startup and scheduled refresh retry after failure and can stop', async () => {
  let callback;
  let calls = 0;
  let cancelled;
  const errors = [];
  const handle = startCacheRefresh(async () => {
    if (++calls === 1) throw new Error('offline');
  }, {
    intervalMs: 1000,
    schedule: (fn, ms) => { assert.equal(ms, 1000); callback = fn; return 7; },
    cancel: timer => { cancelled = timer; },
    onError: err => errors.push(err.message),
  });
  await handle.initial;
  assert.deepEqual(errors, ['offline']);
  await callback();
  assert.equal(calls, 2);
  handle.stop();
  assert.equal(cancelled, 7);
});

test('failed startup schedules a fast retry rather than waiting for the hourly interval', async () => {
  let retry, calls = 0;
  const handle = startCacheRefresh(async () => {
    if (++calls === 1) throw Error('502');
  }, {
    schedule: () => 1, cancel: () => {}, onError: () => {},
    scheduleRetry: (fn, ms) => { assert.equal(ms, 60000); retry = fn; return 2; },
    cancelRetry: () => {},
  });
  await handle.initial;
  assert.equal(typeof retry, 'function');
  await retry();
  assert.equal(calls, 2);
  handle.stop();
});
