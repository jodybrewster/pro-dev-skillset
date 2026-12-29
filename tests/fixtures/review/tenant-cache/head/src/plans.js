export async function getPlan(db, tenantId, planCode) {
  return db.plans.findOne({ tenantId, code: planCode });
}
