import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceInvoice } from '../src/invoice.js';
import { fakeDb } from './helpers.js';

const rows = [{ tenantId: 'acme', code: 'pro', unitPrice: 1000 }];

test('prices each line at the plan unit price', async () => {
  const db = fakeDb(rows);
  const total = await priceInvoice(db, 'acme', [{ planCode: 'pro', quantity: 3 }]);
  assert.equal(total, 3000);
});

test('an unknown plan is an error', async () => {
  const db = fakeDb(rows);
  await assert.rejects(priceInvoice(db, 'acme', [{ planCode: 'gold', quantity: 1 }]), /unknown plan gold/);
});
