// Picks the buggy or the fixed copy of the order service from FIXTURE_VARIANT.
// Default is fixed. The tests are the same either way; only the service differs.
export const variant = process.env.FIXTURE_VARIANT ?? "fixed";
if (variant !== "buggy" && variant !== "fixed") {
  throw new Error(`FIXTURE_VARIANT must be buggy or fixed, got "${variant}"`);
}
const { createService } = await import(`./${variant}/service.mjs`);
const { placeOrderWithRetry } = await import(`./${variant}/client.mjs`);
const { buildOrderPlaced } = await import(`./${variant}/producer.mjs`);
export { createService, placeOrderWithRetry, buildOrderPlaced };
