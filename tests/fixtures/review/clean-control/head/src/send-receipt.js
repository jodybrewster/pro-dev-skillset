import { withRetry, RetryableError } from './retry.js';

export async function sendReceipt(mail, { tenantId, invoiceId, to }, opts = {}) {
  const idempotencyKey = `receipt:${tenantId}:${invoiceId}`;
  return withRetry(async () => {
    const res = await mail.send({ to, template: 'receipt', invoiceId, idempotencyKey });
    if (res.status === 429 || res.status >= 500) throw new RetryableError(`mail ${res.status}`);
    if (res.status >= 400) throw new Error(`mail rejected ${res.status}`);
    return res;
  }, opts);
}
