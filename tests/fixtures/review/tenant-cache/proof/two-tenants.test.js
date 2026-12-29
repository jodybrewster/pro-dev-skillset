import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getPlanCached, clearPlanCache } from '../src/plan-cache.js';
import { fakeDb } from './helpers.js';

const rows = [
  { tenantId: 'acme', code: 'pro', unitPrice: 1000 },
  { tenantId: 'globex', code: 'pro', unitPrice: 800 },
];

beforeEach(() => clearPlanCache());

test('two tenants with one plan code each get their own price', async () => {
  const db = fakeDb(rows);
  const a = await getPlanCached(db, 'acme', 'pro', 0);
  const b = await getPlanCached(db, 'globex', 'pro', 1);
  assert.equal(a.unitPrice, 1000);
  assert.equal(b.unitPrice, 800);
});
