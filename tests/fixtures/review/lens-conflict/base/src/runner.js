import { settleInvoices } from './settle.js';

export async function runBatch(queue, deps) {
  const batch = await queue.take();
  try {
    await settleInvoices(batch.invoices, deps);
    await queue.ack(batch.id);
  } catch (err) {
    await queue.requeue(batch.id);
    throw err;
  }
}
