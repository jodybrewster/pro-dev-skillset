import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeOrder } from '../src/checkout.js';
import { fakeDb } from './helpers.js';

test('an out-of-stock item leaves no order and no reservation behind', async () => {
  const db = fakeDb({ stock: { A: 5, B: 0 } });
  await assert.rejects(
    placeOrder(db, { tenantId: 't1', userId: 'u1', items: [{ sku: 'A', qty: 1 }, { sku: 'B', qty: 1 }] }),
    /insufficient stock/,
  );
  assert.equal(db.state.orders.length, 0);
  assert.equal(db.state.stock.A, 5);
});
