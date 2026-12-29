// In-memory stand-in for the database behind the order service. Fictional.
// Every operation yields once, like a real round trip, so two requests in flight
// interleave in a fixed, repeatable order (no timers, no sleeps, no randomness).

export function createStore({ stock = {}, prices = {} } = {}) {
  const stockBySku = new Map(Object.entries(stock));
  const priceBySku = new Map(Object.entries(prices));
  const orders = [];
  const byKey = new Map();

  return {
    async getStock(sku) {
      await Promise.resolve();
      return stockBySku.get(sku) ?? 0;
    },
    async setStock(sku, n) {
      await Promise.resolve();
      stockBySku.set(sku, n);
    },
    // One step with no yield between the check and the write: the shape of
    // `UPDATE stock SET n = n - :qty WHERE sku = :sku AND n >= :qty`.
    async decrementIfAvailable(sku, qty) {
      await Promise.resolve();
      const have = stockBySku.get(sku) ?? 0;
      if (have < qty) return false;
      stockBySku.set(sku, have - qty);
      return true;
    },
    async getPriceCents(sku) {
      await Promise.resolve();
      return priceBySku.get(sku) ?? 0;
    },
    async insertOrder(order, key) {
      await Promise.resolve();
      orders.push(order);
      if (key) byKey.set(key, order);
      return order;
    },
    async findOrderByKey(key) {
      await Promise.resolve();
      return byKey.get(key) ?? null;
    },
    // Inspection helpers for tests. Not part of the service surface.
    snapshot() {
      return { stock: Object.fromEntries(stockBySku), orders: [...orders] };
    },
  };
}

export class TimeoutError extends Error {
  constructor() {
    super("response lost");
    this.name = "TimeoutError";
  }
}

// The network between client and service. The service finishes the work and then
// the response is lost, which is the case that makes a retry dangerous.
export function createTransport(service, { loseResponses = 0 } = {}) {
  let remaining = loseResponses;
  return {
    async call(request) {
      const response = await service.placeOrder(request);
      if (remaining > 0) {
        remaining -= 1;
        throw new TimeoutError();
      }
      return response;
    },
  };
}
