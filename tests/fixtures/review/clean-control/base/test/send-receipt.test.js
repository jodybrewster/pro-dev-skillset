import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendReceipt } from '../src/send-receipt.js';
import { fakeMail } from './helpers.js';

const input = { tenantId: 't1', invoiceId: 'inv-9', to: 'a@example.test' };

test('sends one receipt with a key built from tenant and invoice', async () => {
  const mail = fakeMail([202]);
  await sendReceipt(mail, input);
  assert.equal(mail.sent.length, 1);
  assert.equal(mail.sent[0].idempotencyKey, 'receipt:t1:inv-9');
});

test('a rejected receipt is an error', async () => {
  const mail = fakeMail([400]);
  await assert.rejects(sendReceipt(mail, input), /mail rejected 400/);
});
