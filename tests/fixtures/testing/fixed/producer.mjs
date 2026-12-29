// order.placed as the order service publishes it.
// Fix (contract): the rename is additive. The new name ships beside the old one,
// and totalCents is removed only after every consumer contract stops requiring it.
export function buildOrderPlaced(order) {
  return {
    orderId: order.orderId,
    sku: order.sku,
    qty: order.qty,
    totalCents: order.totalCents,
    grandTotalCents: order.totalCents,
  };
}
