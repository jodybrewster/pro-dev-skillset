export async function sendReceipt(mail, { tenantId, invoiceId, to }) {
  const idempotencyKey = `receipt:${tenantId}:${invoiceId}`;
  const res = await mail.send({ to, template: 'receipt', invoiceId, idempotencyKey });
  if (res.status >= 400) throw new Error(`mail rejected ${res.status}`);
  return res;
}
