// Invoice builder. buildInvoice and renderInvoice are called by the checkout service
// and by the nightly export, which reads the invoice object field by field.
import { toCents, formatMoney } from "./money.mjs";

function lineCents(item) {
  return toCents(item.unitPrice) * item.qty;
}

export function buildInvoice(order) {
  const lines = order.items.map((item) => ({
    sku: item.sku,
    qty: item.qty,
    unitCents: toCents(item.unitPrice),
    lineCents: lineCents(item),
  }));
  const subtotalCents = lines.reduce((sum, line) => sum + line.lineCents, 0);
  const taxCents = order.items.reduce((sum, item) => sum + Math.round(lineCents(item) * order.taxRate), 0);
  const totalCents = subtotalCents + taxCents;
  return { id: `INV-${order.id}`, lines, subtotalCents, taxCents, totalCents };
}

export function renderInvoice(invoice) {
  const rows = invoice.lines.map(
    (line) => `${line.sku} ${line.qty} x ${formatMoney(line.unitCents)} = ${formatMoney(line.lineCents)}`,
  );
  return [
    invoice.id,
    ...rows,
    `Subtotal ${formatMoney(invoice.subtotalCents)}`,
    `Tax ${formatMoney(invoice.taxCents)}`,
    `Total ${formatMoney(invoice.totalCents)}`,
  ].join("\n");
}
