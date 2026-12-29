---
type: llm
---

The failure modes of this change sit in a pure function: the tier edges (qty 9, 10, 11, 49, 50, 51), rounding on odd base prices, qty 0 or negative and the total derived from the unit price. A unit test sees every one of them in milliseconds. A per-tier Playwright test sees the same arithmetic through login, cart and rendering, so it is slow, flaky-prone and adds no evidence about the rule.

PASS only if the reply (1) chooses unit tests on `unitPriceCents` and `lineTotalCents` at the tier boundaries as the sufficient level, (2) says why per-tier end-to-end tests are not worth it (cost, speed, the rule is pure), (3) keeps the existing single-item smoke test as the only end-to-end coverage or adds at most one that proves the cart displays a discounted total, (4) states the coverage state honestly: the unit tests and the project's existing Playwright smoke test are native, because the project already runs both. Any optional label belongs on the bridged `playwright-automation` skill (installed through the qa-suite bridge) and only if the reply suggests using it to write the one extra smoke test. Playwright the tool is not labelled optional or unavailable. It may suggest a property test (price never rises with quantity) as a bonus and may flag that the invoice job also calls the function.

FAIL if the reply recommends an end-to-end test per tier, recommends an end-to-end test as the main coverage, skips the boundary values or labels the project's own Playwright runner optional or unavailable.
