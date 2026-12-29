import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleInvoices } from '../src/settle.js';
import { fakeLedger } from './helpers.js';

test('nothing is still charging after a failed batch has reported', async () => {
  const charges = [];
  const gateway = {
    async charge(invoiceId) {
      if (invoiceId === 'inv-3') throw new Error('declined inv-3');
      await new Promise((r) => setTimeout(r, 40));
      charges.push(invoiceId);
    },
  };
  const invoices = [1, 2, 3, 4].map((n) => ({ id: `inv-${n}`, amount: 100 }));
  await assert.rejects(settleInvoices(invoices, { gateway, ledger: fakeLedger() }), /declined/);
  const atReport = charges.length;
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(charges.length, atReport);
});
