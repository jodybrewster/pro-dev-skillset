import { randomUUID } from "node:crypto";

// Retries a call when the response is lost. The key is made once per logical
// order, before the loop, so every attempt carries the same one.
export async function placeOrderWithRetry(transport, request, { attempts = 3 } = {}) {
  const keyed = { ...request, idempotencyKey: request.idempotencyKey ?? randomUUID() };
  let last;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await transport.call(keyed);
    } catch (err) {
      if (err.name !== "TimeoutError") throw err;
      last = err;
    }
  }
  throw last;
}
