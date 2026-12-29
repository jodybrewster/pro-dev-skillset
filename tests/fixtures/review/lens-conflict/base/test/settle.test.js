import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleInvoices } from '../src/settle.js';
import { fakeGateway, fakeLedger } from './helpers.js';

const invoices = [1, 2, 3, 4].map((n) => ({ id: `inv-${n}`, amount: 100 * n }));

test('charges every invoice once and records it', async () => {
  const gateway = fakeGateway();
  const ledger = fakeLedger();
  await settleInvoices(invoices, { gateway, ledger });
  assert.equal(gateway.charges.length, 4);
  assert.equal(ledger.done.size, 4);
});

test('skips an invoice that is already in the ledger', async () => {
  const gateway = fakeGateway();
  const ledger = fakeLedger();
  ledger.done.add('inv-2');
  await settleInvoices(invoices, { gateway, ledger });
  assert.deepEqual(gateway.charges.map((c) => c.invoiceId), ['inv-1', 'inv-3', 'inv-4']);
});
