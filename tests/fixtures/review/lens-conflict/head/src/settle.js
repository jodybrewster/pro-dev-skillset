export async function settleInvoices(invoices, { gateway, ledger }) {
  await Promise.all(
    invoices.map(async (inv) => {
      if (await ledger.has(inv.id)) return;
      await gateway.charge(inv.id, inv.amount);
      await ledger.record(inv.id);
    }),
  );
}
