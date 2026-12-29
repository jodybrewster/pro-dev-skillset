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
