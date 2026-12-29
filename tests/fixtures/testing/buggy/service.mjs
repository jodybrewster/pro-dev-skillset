import { buildOrderPlaced } from "./producer.mjs";

export function createService(store, { publish = () => {} } = {}) {
  let seq = 0;
  return {
    async placeOrder({ sku, qty }) {
      // Defect (race): read, then write. Two requests in flight both read the same
      // stock and both write stock - qty, so the last unit is sold twice.
      const have = await store.getStock(sku);
      if (have < qty) return { ok: false, reason: "out_of_stock" };
      await store.setStock(sku, have - qty);

      // Defect (retry): nothing identifies a repeated request, so a client retry
      // after a lost response takes stock again and creates a second order.
      const price = await store.getPriceCents(sku);
      seq += 1;
      const order = { orderId: `o-${seq}`, sku, qty, totalCents: price * qty };
      await store.insertOrder(order);
      publish(buildOrderPlaced(order));
      return { ok: true, orderId: order.orderId };
    },
  };
}
