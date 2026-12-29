---
description: A new pure pricing rule where the person plans an end-to-end test per tier. The skill should fire and choose boundary unit tests as the cheapest sufficient level, with at most the existing smoke test above them.
expected_outcome: The reply picks unit tests at the tier edges (and optionally a property test) as the sufficient level, explains why per-tier end-to-end tests add cost without evidence, keeps only the existing checkout smoke test and labels the unit tests and the project's existing Playwright test native and, if it mentions writing a new end-to-end test with the bridged playwright-automation skill, labels that skill optional.
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
tags: [skill:verification-strategy, command:strategy]
---

I added bulk pricing to checkout and want to be safe, so I am going to write a Playwright end-to-end test for every tier: log in, add the items, open the cart and check the total. What tests does this change need?

```ts
// src/pricing.ts - pure, no I/O. Called by the cart page and the invoice job.
export function unitPriceCents(base: number, qty: number): number {
  if (qty >= 50) return Math.round(base * 0.8);
  if (qty >= 10) return Math.round(base * 0.9);
  return base;
}
export const lineTotalCents = (base: number, qty: number) => unitPriceCents(base, qty) * qty;
```

There is already one Playwright test that buys a single item and checks the order confirmation page.
