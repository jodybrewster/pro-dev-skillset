// The suite the team already had. Every test here passes on the buggy service
// and on the fixed one, which is the point: it never looks at the three places
// where the defects live (a repeated request, two requests at once, the shape
// the consumer reads).
import test from "node:test";
import assert from "node:assert/strict";
import { createStore, createTransport } from "./store.mjs";
import { toInvoiceLine } from "./consumer.mjs";
import { createService, placeOrderWithRetry, buildOrderPlaced, variant } from "./variant.mjs";

const fresh = (stock = { widget: 5 }) =>
  createStore({ stock, prices: { widget: 250 } });

test(`[${variant}] places an order and takes stock`, async () => {
  const store = fresh();
  const service = createService(store);
  const res = await service.placeOrder({ sku: "widget", qty: 2 });
  assert.equal(res.ok, true);
  assert.match(res.orderId, /^o-/);
  assert.equal(store.snapshot().stock.widget, 3);
});

test(`[${variant}] rejects an order when stock is short`, async () => {
  const service = createService(fresh({ widget: 1 }));
  const res = await service.placeOrder({ sku: "widget", qty: 2 });
  assert.deepEqual(res, { ok: false, reason: "out_of_stock" });
});

test(`[${variant}] the client retries after a lost response and gets an order id`, async () => {
  const service = createService(fresh());
  const transport = createTransport(service, { loseResponses: 1 });
  const res = await placeOrderWithRetry(transport, { sku: "widget", qty: 1 });
  assert.equal(res.ok, true);
  assert.ok(res.orderId);
});

test(`[${variant}] the producer publishes order.placed with an orderId`, async () => {
  const sent = [];
  const service = createService(fresh(), { publish: (m) => sent.push(m) });
  await service.placeOrder({ sku: "widget", qty: 1 });
  assert.equal(sent.length, 1);
  assert.ok(sent[0].orderId);
});

test(`[${variant}] billing turns a sample order.placed into an invoice line`, () => {
  // A hand-written sample from the day billing was built. It is not what the
  // producer sends today.
  const sample = { orderId: "o-1", sku: "widget", qty: 1, totalCents: 250 };
  assert.deepEqual(toInvoiceLine(sample), { orderId: "o-1", amountCents: 250 });
});

test(`[${variant}] buildOrderPlaced keeps the order id`, () => {
  const m = buildOrderPlaced({ orderId: "o-9", sku: "widget", qty: 1, totalCents: 250 });
  assert.equal(m.orderId, "o-9");
});
