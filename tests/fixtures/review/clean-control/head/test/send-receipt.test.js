import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendReceipt } from '../src/send-receipt.js';
import { fakeMail } from './helpers.js';

const input = { tenantId: 't1', invoiceId: 'inv-9', to: 'a@example.test' };
const noWait = { sleep: async () => {} };

test('sends one receipt with a key built from tenant and invoice', async () => {
  const mail = fakeMail([202]);
  await sendReceipt(mail, input, noWait);
  assert.equal(mail.sent.length, 1);
  assert.equal(mail.sent[0].idempotencyKey, 'receipt:t1:inv-9');
});

test('a rejected receipt is an error and is not retried', async () => {
  const mail = fakeMail([400]);
  await assert.rejects(sendReceipt(mail, input, noWait), /mail rejected 400/);
  assert.equal(mail.sent.length, 1);
});

test('429 and 5xx are retried and every attempt carries the same key', async () => {
  const mail = fakeMail([429, 503, 202]);
  const res = await sendReceipt(mail, input, noWait);
  assert.equal(res.status, 202);
  assert.equal(mail.sent.length, 3);
  assert.deepEqual(new Set(mail.sent.map((m) => m.idempotencyKey)), new Set(['receipt:t1:inv-9']));
});

test('gives up after three attempts and surfaces the last error', async () => {
  const mail = fakeMail([500]);
  await assert.rejects(sendReceipt(mail, input, noWait), /mail 500/);
  assert.equal(mail.sent.length, 3);
});

test('the delay doubles between attempts', async () => {
  const mail = fakeMail([500, 500, 202]);
  const waits = [];
  await sendReceipt(mail, input, { baseMs: 100, sleep: async (ms) => waits.push(ms) });
  assert.deepEqual(waits, [100, 200]);
});

test('a cancelled request sends nothing and stops the retries', async () => {
  const controller = new AbortController();
  const mail = fakeMail([500]);
  const sleep = async () => controller.abort(new Error('request cancelled'));
  await assert.rejects(sendReceipt(mail, input, { signal: controller.signal, sleep }), /request cancelled/);
  assert.equal(mail.sent.length, 1);
});

test('a signal that is already aborted sends nothing', async () => {
  const controller = new AbortController();
  controller.abort(new Error('request cancelled'));
  const mail = fakeMail([202]);
  await assert.rejects(sendReceipt(mail, input, { signal: controller.signal }), /request cancelled/);
  assert.equal(mail.sent.length, 0);
});
