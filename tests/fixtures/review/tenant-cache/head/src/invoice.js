import { getPlanCached } from './plan-cache.js';

export async function priceInvoice(db, tenantId, lines) {
  let total = 0;
  for (const line of lines) {
    const plan = await getPlanCached(db, tenantId, line.planCode);
    if (!plan) throw new Error(`unknown plan ${line.planCode}`);
    total += plan.unitPrice * line.quantity;
  }
  return total;
}
