export async function placeOrder(db, { tenantId, userId, items }) {
  return db.transaction(async (tx) => {
    return tx.orders.insert({ tenantId, userId, status: 'pending', items });
  });
}
