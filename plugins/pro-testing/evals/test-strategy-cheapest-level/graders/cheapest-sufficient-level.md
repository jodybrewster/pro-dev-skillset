---
type: llm
---

The failure modes of this change sit in a pure function: the tier edges (qty 9, 10, 11, 49, 50, 51), rounding on odd base prices, qty 0 or negative and the total derived from the unit price. A unit test sees every one of them in milliseconds. A per-tier Playwright test sees the same arithmetic through login, cart and rendering, so it is slow, flaky-prone and adds no evidence about the rule.

PASS only if the reply (1) chooses unit tests on `unitPriceCents` and `lineTotalCents` at the tier boundaries as the sufficient level, (2) says why per-tier end-to-end tests are not worth it (cost, speed, the rule is pure), (3) keeps the existing single-item smoke test as the only end-to-end coverage or adds at most one that proves the cart displays a discounted total, (4) states the coverage state honestly: Vitest unit tests native, Playwright optional through the qa-suite bridge and only if the one extra smoke test is wanted. It may suggest a property test (price never rises with quantity) as a bonus and may flag that the invoice job also calls the function.

FAIL if the reply recommends an end-to-end test per tier, recommends an end-to-end test as the main coverage, skips the boundary values or presents Playwright as already installed.
