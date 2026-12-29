import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withRetry } from '../src/retry.js';

test('attempts must be a positive integer', async () => {
  await assert.rejects(withRetry(async () => 1, { attempts: 0 }), RangeError);
});

test('the default sleep is cut short by an abort', async () => {
  const controller = new AbortController();
  const { RetryableError } = await import('../src/retry.js');
  const started = Date.now();
  const run = withRetry(async () => { throw new RetryableError('x'); }, { baseMs: 10_000, signal: controller.signal });
  setTimeout(() => controller.abort(new Error('stop')), 20);
  await assert.rejects(run, /stop/);
  assert.ok(Date.now() - started < 2000);
});

test('an already-aborted signal rejects before the first attempt', async () => {
  const controller = new AbortController();
  controller.abort(new Error('already stopped'));
  let calls = 0;
  await assert.rejects(withRetry(async () => { calls++; return 1; }, { signal: controller.signal }), /already stopped/);
  assert.equal(calls, 0);
});

test('the default sleep resolves on its timer and the retry then succeeds', async () => {
  const { RetryableError } = await import('../src/retry.js');
  const controller = new AbortController();
  let calls = 0;
  const result = await withRetry(async (attempt) => {
    calls++;
    if (attempt === 1) throw new RetryableError('once');
    return 'ok';
  }, { baseMs: 5, signal: controller.signal });
  assert.equal(result, 'ok');
  assert.equal(calls, 2);
});

test('an abort that arrives while the default sleep is pending rejects at once', async () => {
  const controller = new AbortController();
  const { RetryableError } = await import('../src/retry.js');
  const run = withRetry(async () => { throw new RetryableError('x'); }, { baseMs: 10_000, signal: controller.signal });
  setTimeout(() => controller.abort(), 10);
  await assert.rejects(run);
});
