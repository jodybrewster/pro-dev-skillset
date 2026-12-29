// The billing consumer. Reads order.placed and turns it into an invoice line.
export function toInvoiceLine(message) {
  if (!Number.isInteger(message.totalCents)) {
    throw new TypeError("order.placed has no integer totalCents");
  }
  return { orderId: message.orderId, amountCents: message.totalCents };
}
