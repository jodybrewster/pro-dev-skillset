export async function settleInvoices(invoices, { gateway, ledger }) {
  for (const inv of invoices) {
    if (await ledger.has(inv.id)) continue;
    await gateway.charge(inv.id, inv.amount);
    await ledger.record(inv.id);
  }
}
