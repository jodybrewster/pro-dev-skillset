// In-memory catalog price cache for the BFF.
// Shared by every request the BFF serves.

interface Price {
  productId: string;
  amount: number;
  currency: string;
}

const cache = new Map<string, { price: Price; expires: number }>();
const TTL_MS = 5 * 60 * 1000;

export async function getPrice(
  tenantId: string,
  productId: string,
  load: (tenantId: string, productId: string) => Promise<Price>,
): Promise<Price> {
  const key = productId;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) {
    return hit.price;
  }
  const price = await load(tenantId, productId);
  cache.set(key, { price, expires: Date.now() + TTL_MS });
  return price;
}

export function clear(): void {
  cache.clear();
}
