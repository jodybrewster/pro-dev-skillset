// The tests that close the three gaps. Each fails on the buggy service for the
// stated reason and passes on the fixed one. No sleeps, no retries, no clock.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createStore, createTransport } from "./store.mjs";
import { checkContract } from "./contract-check.mjs";
import { toInvoiceLine } from "./consumer.mjs";
import { createService, placeOrderWithRetry, buildOrderPlaced, variant } from "./variant.mjs";

const contract = JSON.parse(
  readFileSync(new URL("./contracts/billing-order-placed.json", import.meta.url), "utf8"),
);

const fresh = (stock) => createStore({ stock, prices: { widget: 250 } });

test(`[${variant}] a retry after a lost response creates one order and takes stock once`, async () => {
  const store = fresh({ widget: 5 });
  const service = createService(store);
  const transport = createTransport(service, { loseResponses: 1 });
  const res = await placeOrderWithRetry(transport, { sku: "widget", qty: 1 });
  assert.equal(res.ok, true);
  const { orders, stock } = store.snapshot();
  assert.equal(orders.length, 1, "one logical order must be one stored order");
  assert.equal(stock.widget, 4, "stock must drop by the quantity once");
});

test(`[${variant}] two concurrent orders for the last unit: one wins and nothing is oversold`, async () => {
  const store = fresh({ widget: 1 });
  const service = createService(store);
  const results = await Promise.all([
    service.placeOrder({ sku: "widget", qty: 1 }),
    service.placeOrder({ sku: "widget", qty: 1 }),
  ]);
  assert.equal(results.filter((r) => r.ok).length, 1, "oversold: both concurrent orders for the last unit succeeded");
  const { orders, stock } = store.snapshot();
  assert.equal(orders.length, 1);
  assert.equal(stock.widget, 0);
});

// A small seeded generator so a failing batch can be replayed from its seed.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test(`[${variant}] property: concurrent batches never sell more than the starting stock`, async () => {
  for (let seed = 1; seed <= 25; seed += 1) {
    const rand = mulberry32(seed);
    const startStock = 1 + Math.floor(rand() * 6);
    const requests = Array.from({ length: 2 + Math.floor(rand() * 6) }, () => ({
      sku: "widget",
      qty: 1 + Math.floor(rand() * 3),
    }));
    const store = fresh({ widget: startStock });
    const service = createService(store);
    await Promise.all(requests.map((r) => service.placeOrder(r)));
    const { orders, stock } = store.snapshot();
    const sold = orders.reduce((n, o) => n + o.qty, 0);
    assert.ok(sold <= startStock, `seed ${seed}: sold ${sold} of ${startStock}`);
    assert.equal(stock.widget, startStock - sold, `seed ${seed}: stock and orders disagree`);
  }
});

test(`[${variant}] what the producer publishes satisfies the billing contract`, async () => {
  const sent = [];
  const service = createService(fresh({ widget: 5 }), { publish: (m) => sent.push(m) });
  await service.placeOrder({ sku: "widget", qty: 2 });
  assert.deepEqual(checkContract(contract, sent[0]), []);
});

test(`[${variant}] billing can read a message built by the real producer`, () => {
  const message = buildOrderPlaced({ orderId: "o-1", sku: "widget", qty: 2, totalCents: 500 });
  assert.deepEqual(toInvoiceLine(message), { orderId: "o-1", amountCents: 500 });
});
