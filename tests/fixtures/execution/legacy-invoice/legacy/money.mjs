// Money helpers shared by invoices and the ledger. Amounts inside the system are integer cents.
export function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

export function formatMoney(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
