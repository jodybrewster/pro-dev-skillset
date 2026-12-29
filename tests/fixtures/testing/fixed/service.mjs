import { buildOrderPlaced } from "./producer.mjs";

export function createService(store, { publish = () => {} } = {}) {
  let seq = 0;
  return {
    async placeOrder({ sku, qty, idempotencyKey }) {
      // Fix (retry): a repeated request with the same key gets the first answer back.
      // Residual risk: two requests with the same key in flight at once can both
      // miss this lookup. Closing that needs a unique constraint in the real database.
      if (idempotencyKey) {
        const prior = await store.findOrderByKey(idempotencyKey);
        if (prior) return { ok: true, orderId: prior.orderId, replayed: true };
      }

      // Fix (race): check and decrement are one atomic step in the store.
      const reserved = await store.decrementIfAvailable(sku, qty);
      if (!reserved) return { ok: false, reason: "out_of_stock" };

      const price = await store.getPriceCents(sku);
      seq += 1;
      const order = { orderId: `o-${seq}`, sku, qty, totalCents: price * qty };
      await store.insertOrder(order, idempotencyKey);
      publish(buildOrderPlaced(order));
      return { ok: true, orderId: order.orderId };
    },
  };
}
