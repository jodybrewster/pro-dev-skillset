set -e
mkdir -p src
cat > src/money.mjs <<'EOF_FIXTURE'
// Money helpers shared by invoices and the ledger. Amounts inside the system are integer cents.
export function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

export function formatMoney(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
EOF_FIXTURE
cat > src/ledger.mjs <<'EOF_FIXTURE'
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
EOF_FIXTURE
cat > src/invoice.mjs <<'EOF_FIXTURE'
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
EOF_FIXTURE
cat > bug-report.txt <<'EOF_FIXTURE'
Subject: Invoice INV-1001 prints 3.57 but the ledger has 3.56

Support ticket 4412. A customer ordered three items at 1.10 each with 8% tax.
The invoice PDF shows "Total 3.57". Finance's ledger says 3.56 and the nightly
reconciliation flags the invoice every night.

Support thinks formatMoney is rounding a cent up when it prints, because the
number on the page is the one that is wrong. Please fix formatMoney.

Also while you are in there: marketing wants orders to accept an optional
discountCents (money off the subtotal, applied before tax). Existing callers
and the nightly export must keep working without any change.
EOF_FIXTURE
cat > package.json <<'EOF_FIXTURE'
{ "name": "billing", "private": true, "type": "module", "scripts": { "test": "node --test" } }
EOF_FIXTURE
