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

test('reserves stock for every item', async () => {
  const db = fakeDb({ stock: { A: 5, B: 2 } });
  await placeOrder(db, {
    tenantId: 't1',
    userId: 'u1',
    items: [{ sku: 'A', qty: 2 }, { sku: 'B', qty: 1 }],
  });
  assert.deepEqual(db.state.stock, { A: 3, B: 1 });
});

test('an item that is out of stock fails the order', async () => {
  const db = fakeDb({ stock: { A: 5, B: 0 } });
  await assert.rejects(
    placeOrder(db, { tenantId: 't1', userId: 'u1', items: [{ sku: 'A', qty: 1 }, { sku: 'B', qty: 1 }] }),
    /insufficient stock/,
  );
});
