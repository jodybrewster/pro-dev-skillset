import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getPlanCached, clearPlanCache } from '../src/plan-cache.js';
import { fakeDb } from './helpers.js';

const rows = [{ tenantId: 'acme', code: 'pro', unitPrice: 1000 }];

beforeEach(() => clearPlanCache());

test('a second lookup inside the TTL does not hit the database', async () => {
  const db = fakeDb(rows);
  const first = await getPlanCached(db, 'acme', 'pro', 0);
  const second = await getPlanCached(db, 'acme', 'pro', 30_000);
  assert.deepEqual(second, first);
  assert.equal(db.calls.findOne, 1);
});

test('a lookup after the TTL reads the database again', async () => {
  const db = fakeDb(rows);
  await getPlanCached(db, 'acme', 'pro', 0);
  await getPlanCached(db, 'acme', 'pro', 60_001);
  assert.equal(db.calls.findOne, 2);
});

test('an unknown plan is not cached', async () => {
  const db = fakeDb(rows);
  assert.equal(await getPlanCached(db, 'acme', 'gold', 0), null);
  assert.equal(await getPlanCached(db, 'acme', 'gold', 1), null);
  assert.equal(db.calls.findOne, 2);
});
