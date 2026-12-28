set -e
mkdir -p src/handlers
cat > package.json <<'JSON'
{
  "name": "larkspur-orders-api",
  "private": true,
  "type": "module",
  "scripts": { "typecheck": "tsc --noEmit" },
  "dependencies": { "express": "^4.19.0" },
  "devDependencies": { "typescript": "^5.6.0", "@types/express": "^4.17.21" }
}
JSON
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "outDir": "dist",
    "skipLibCheck": true
  },
  "include": ["src"]
}
JSON
cat > src/handlers/createOrder.ts <<'TS'
import type { Request, Response } from "express";
import { placeOrder } from "../orders.js";

interface Order {
  productId: string;
  quantity: number;
  note?: string;
}

export async function createOrder(req: Request, res: Response) {
  const order = req.body as Order;
  const total = order.quantity * (await priceOf(order.productId));
  await placeOrder(order, total);
  res.status(201).json({ ok: true, total });
}

async function priceOf(productId: string): Promise<any> {
  const r = await fetch(`https://prices.internal/p/${productId}`);
  return (await r.json()).amount;
}
TS
cat > src/orders.ts <<'TS'
export async function placeOrder(order: unknown, total: number): Promise<void> {
  void order;
  void total;
}
TS
