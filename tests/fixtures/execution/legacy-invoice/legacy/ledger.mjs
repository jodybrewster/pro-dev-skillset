// The accounting ledger reconciles every issued invoice against this figure.
// Owned by the finance team. Do not change it from the invoice code.
import { toCents } from "./money.mjs";

export function ledgerTotalCents(order) {
  const subtotal = order.items.reduce((sum, item) => sum + toCents(item.unitPrice) * item.qty, 0);
  const taxable = subtotal - (order.discountCents || 0);
  return taxable + Math.round(taxable * order.taxRate);
}

export function reconciles(invoice, order) {
  return invoice.totalCents === ledgerTotalCents(order);
}
