import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeOrder } from '../src/checkout.js';
import { fakeDb } from './helpers.js';

test('places a pending order for the shopper', async () => {
  const db = fakeDb({ stock: { A: 5 } });
  const order = await placeOrder(db, { tenantId: 't1', userId: 'u1', items: [{ sku: 'A', qty: 1 }] });
  assert.equal(order.status, 'pending');
  assert.equal(db.state.orders.length, 1);
});
