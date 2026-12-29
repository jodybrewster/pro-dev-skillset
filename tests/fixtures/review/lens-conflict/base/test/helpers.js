export function fakeGateway({ delayMs = 0, failOn = [] } = {}) {
  const charges = [];
  return {
    charges,
    async charge(invoiceId, amount, opts = {}) {
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      if (failOn.includes(invoiceId)) throw new Error(`declined ${invoiceId}`);
      charges.push({ invoiceId, amount, key: opts.idempotencyKey });
    },
  };
}

export function fakeLedger() {
  const done = new Set();
  return {
    done,
    async has(id) { return done.has(id); },
    async record(id) { done.add(id); },
  };
}

export function fakeQueue(batch) {
  const events = [];
  return {
    events,
    async take() { return batch; },
    async ack(id) { events.push(`ack ${id}`); },
    async requeue(id) { events.push(`requeue ${id}`); },
  };
}
