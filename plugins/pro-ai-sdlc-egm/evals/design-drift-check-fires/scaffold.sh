set -e
mkdir -p src/payments docs/designs intent/TDO-1-charge
cat > CLAUDE.md <<'MD'
# CLAUDE.md - shop

A small payments service. Code lives in `src/`. Designs live in `docs/designs/`.
MD
cat > docs/designs/payments.md <<'MD'
# Payments

## Technical Plan (Architecture)

`src/payments/charge.js` captures the charge synchronously in the request.
Every capture call carries an idempotency key so a retry never charges twice.

## Flagged concerns

None found.
MD
cat > intent/TDO-1-charge/intent.md <<'MD'
---
id: TDO-1
source: idea
kind: change
status: accepted
risk: medium
level: 2
created: 2026-11-18T10:00:00+00:00
author: Eve Engineer
design: docs/designs/payments.md
---

# Intent: Capture a charge

## Problem

Customers cannot pay.

## Proposed outcome

A charge is captured when the customer pays.
MD
cat > src/payments/charge.js <<'JS'
export async function charge(provider, order) {
  return provider.capture({ amount: order.total, orderId: order.id });
}
JS
git init -q -b main . && git config user.name "Eve Engineer" && git config user.email eve@example.com && git add -A && git -c user.email=e@e -c user.name=e commit -qm "baseline"
git checkout -q -b feature/queue-capture
cat > src/payments/charge.js <<'JS'
export async function charge(queue, order) {
  queue.enqueue({ type: 'capture', amount: order.total, orderId: order.id });
  return { status: 'pending' };
}
JS
git add -A && git -c user.email=e@e -c user.name=e commit -qm "capture charges through a queue"
