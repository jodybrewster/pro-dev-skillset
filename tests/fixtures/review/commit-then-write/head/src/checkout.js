export async function placeOrder(db, { tenantId, userId, items }) {
  const order = await db.transaction(async (tx) => {
    return tx.orders.insert({ tenantId, userId, status: 'pending', items });
  });
  for (const item of items) {
    await db.stock.reserve(tenantId, item.sku, item.qty);
  }
  return order;
}
