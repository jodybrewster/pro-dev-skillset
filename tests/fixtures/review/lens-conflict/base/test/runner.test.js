import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBatch } from '../src/runner.js';
import { fakeGateway, fakeLedger, fakeQueue } from './helpers.js';

const batch = { id: 'b1', invoices: [{ id: 'inv-1', amount: 100 }, { id: 'inv-2', amount: 200 }] };

test('acknowledges a batch that settles', async () => {
  const queue = fakeQueue(batch);
  await runBatch(queue, { gateway: fakeGateway(), ledger: fakeLedger() });
  assert.deepEqual(queue.events, ['ack b1']);
});
