// order.placed as the order service publishes it.
// Defect (contract): totalCents was renamed to grandTotalCents in a refactor.
// Billing still reads totalCents.
export function buildOrderPlaced(order) {
  return {
    orderId: order.orderId,
    sku: order.sku,
    qty: order.qty,
    grandTotalCents: order.totalCents,
  };
}
