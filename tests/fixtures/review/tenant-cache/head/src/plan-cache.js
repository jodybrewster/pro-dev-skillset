import { getPlan } from './plans.js';

const TTL_MS = 60_000;
const cache = new Map();

export function planCacheKey(planCode) {
  return `plan:${planCode}`;
}

export async function getPlanCached(db, tenantId, planCode, now = Date.now()) {
  const key = planCacheKey(planCode);
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.plan;
  const plan = await getPlan(db, tenantId, planCode);
  if (plan) cache.set(key, { plan, expires: now + TTL_MS });
  return plan;
}

export function clearPlanCache() {
  cache.clear();
}
