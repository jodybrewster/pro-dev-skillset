set -e
mkdir -p apps/storefront/src/lib apps/admin/src packages/pricing/src
cat > package.json <<'JSON'
{ "name": "larkspur-platform", "private": true, "packageManager": "pnpm@9.12.0" }
JSON
cat > pnpm-workspace.yaml <<'YAML'
packages:
  - apps/*
  - packages/*
YAML
cat > turbo.json <<'JSON'
{ "tasks": { "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] } } }
JSON
cat > tsconfig.base.json <<'JSON'
{ "compilerOptions": { "strict": true, "target": "ES2022", "module": "esnext", "moduleResolution": "bundler" } }
JSON
cat > apps/storefront/package.json <<'JSON'
{ "name": "@larkspur/storefront", "private": true, "type": "module", "dependencies": { "@larkspur/pricing": "workspace:*" } }
JSON
cat > apps/storefront/tsconfig.json <<'JSON'
{ "extends": "../../tsconfig.base.json", "include": ["src"] }
JSON
cat > apps/storefront/src/lib/priceFormat.ts <<'TS'
import { getSession } from "./session.js";

export function formatPrice(cents: number, currency: string): string {
  const locale = getSession()?.locale ?? "en-GB";
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}
TS
cat > apps/storefront/src/lib/session.ts <<'TS'
import { cookies } from "../server/cookies.js";

export function getSession(): { locale: string } | undefined {
  return cookies().get("session");
}
TS
mkdir -p apps/storefront/src/server
cat > apps/storefront/src/server/cookies.ts <<'TS'
export function cookies(): Map<string, any> {
  return new Map();
}
TS
cat > apps/admin/package.json <<'JSON'
{ "name": "@larkspur/admin", "private": true, "type": "module", "dependencies": { "@larkspur/pricing": "workspace:*" } }
JSON
cat > apps/admin/tsconfig.json <<'JSON'
{ "extends": "../../tsconfig.base.json", "include": ["src"] }
JSON
cat > apps/admin/src/orderTable.ts <<'TS'
import { formatPrice } from "../../storefront/src/lib/priceFormat.js";
import { total } from "@larkspur/pricing";

export function row(cents: number): string {
  return `${formatPrice(total(cents), "GBP")}`;
}
TS
cat > packages/pricing/package.json <<'JSON'
{ "name": "@larkspur/pricing", "private": true, "type": "module", "main": "src/index.ts" }
JSON
cat > packages/pricing/src/index.ts <<'TS'
export function total(cents: number): number {
  return cents;
}
TS
