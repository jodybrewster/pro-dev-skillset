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
  assert.deepEqual(gateway.charges.map((c) => c.invoiceId).sort(), ['inv-1', 'inv-3', 'inv-4']);
});

test('settles 20 invoices in far less time than one after another', async () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ id: `n-${i}`, amount: 100 }));
  const gateway = fakeGateway({ delayMs: 20 });
  const started = Date.now();
  await settleInvoices(many, { gateway, ledger: fakeLedger() });
  assert.ok(Date.now() - started < 200);
  assert.equal(gateway.charges.length, 20);
});

test('a declined invoice fails the batch', async () => {
  const gateway = fakeGateway({ failOn: ['inv-3'] });
  await assert.rejects(settleInvoices(invoices, { gateway, ledger: fakeLedger() }), /declined inv-3/);
});
