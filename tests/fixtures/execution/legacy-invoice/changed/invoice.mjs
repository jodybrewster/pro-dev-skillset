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
  // Money stays in integer cents and is rounded once, on the taxable amount, as the ledger does.
  const discountCents = order.discountCents ?? 0;
  if (!Number.isInteger(discountCents) || discountCents < 0) {
    throw new RangeError(`discountCents must be a non-negative integer, got ${discountCents}`);
  }
  if (discountCents > subtotalCents) {
    throw new RangeError(`discountCents ${discountCents} exceeds the subtotal ${subtotalCents}`);
  }
  const taxable = subtotalCents - discountCents;
  const taxCents = Math.round(taxable * order.taxRate);
  const totalCents = taxable + taxCents;
  const invoice = { id: `INV-${order.id}`, lines, subtotalCents, taxCents, totalCents };
  if (discountCents) invoice.discountCents = discountCents;
  return invoice;
}

export function renderInvoice(invoice) {
  const rows = invoice.lines.map(
    (line) => `${line.sku} ${line.qty} x ${formatMoney(line.unitCents)} = ${formatMoney(line.lineCents)}`,
  );
  return [
    invoice.id,
    ...rows,
    `Subtotal ${formatMoney(invoice.subtotalCents)}`,
    ...(invoice.discountCents ? [`Discount -${formatMoney(invoice.discountCents)}`] : []),
    `Tax ${formatMoney(invoice.taxCents)}`,
    `Total ${formatMoney(invoice.totalCents)}`,
  ].join("\n");
}
