# Worked test plan: the order service

This plan is for the executable example in `tests/fixtures/testing` in the pro-dev-skillset repository.
The fixture is a test asset of the marketplace repo and is not shipped inside the installed plugin.
It is fictional and needs only Node 22 and no install.

## The change

A refactor of the order service touched three things: how a client retries a lost response, how stock is taken and the shape of the `order.placed` event.
The suite was green before and after.

## What breaks if it is wrong

| Risk | Who pays | Impact | Likelihood | Hard to notice? |
|---|---|---|---|---|
| A retry creates a second order | Customer charged twice, warehouse ships twice | High (money) | Medium: any lost response | Yes: both orders look valid |
| Two requests sell the last unit | Customer told yes then refunded | Medium | Medium: busy product | Yes: shows up as a stock count below zero days later |
| `totalCents` renamed in the event | Billing writes no invoice amount | High (money) | Certain once deployed | No, but only in another team's service after release |

## Does the existing suite see it?

`existing.test.mjs` has six tests.
They place one order, reject a short order, retry once and check an id comes back, check the producer sets `orderId` and check billing reads a hand-written sample.
Each risk above was introduced as a defect in `buggy/` and the six tests stay green, so none of them covers any of the three.
This is the mutation view of the same fact: `buggy/` is a mutant of `fixed/` that the suite fails to kill.

```
FIXTURE_VARIANT=buggy node --test tests/fixtures/testing/existing.test.mjs     # all pass
```

## Level chosen for each risk

| Risk | Level | Why not lower or higher |
|---|---|---|
| Retry duplicates the order | Service plus client against a transport that loses the response after the work | A unit test of the service alone never sees a repeated request. An end-to-end test is slow and cannot lose a response on cue |
| Last unit sold twice | Service against an in-memory store whose operations yield, two calls started together, invariant asserted | A single call never races. A real-database test is a second, smaller test for the conditional update, listed under residual risk |
| Renamed field | Contract test: producer output checked against the file billing owns, plus billing reading real producer output | A producer unit test checks fields the producer thinks matter. An end-to-end test needs billing deployed |

A fourth test is a property test on the race: 25 seeded batches of concurrent orders where sold units never exceed stock.
It finds sizes of batch that the two-request case does not. It also prints the failing seed.

## Regression tests

`regression.test.mjs`, run first on the buggy service to see each fail for the stated reason.

| Test | Fails on buggy because |
|---|---|
| a retry after a lost response creates one order and takes stock once | two orders are stored for one logical order |
| two concurrent orders for the last unit: one wins | both succeed and two orders exist for one unit |
| property: concurrent batches never sell more than the starting stock | seed 1 sells 5 of 4 |
| what the producer publishes satisfies the billing contract | `missing field "totalCents"` |
| billing can read a message built by the real producer | billing throws: no integer `totalCents` |

```
FIXTURE_VARIANT=buggy node --test tests/fixtures/testing/regression.test.mjs   # 5 fail
FIXTURE_VARIANT=fixed node --test tests/fixtures/testing/regression.test.mjs   # 5 pass
node --test tests/unit/testing-fixture.test.mjs                                 # runs both and checks the verdicts
```

## The fixes the tests point at

- Retry: the client makes one idempotency key per logical order before the loop and the service returns the first order for a repeated key.
- Race: one atomic `decrementIfAvailable` in place of a read and a write.
- Contract: the rename becomes additive. `totalCents` stays and `grandTotalCents` is added beside it.

None of the fixes is a retry count, a sleep or a loosened assertion.

## Coverage state

| Part | State |
|---|---|
| The three regression tests and the property loop | Native: plain `node:test`, no install |
| Pact broker and can-i-deploy for the contract | Optional: bridged `contract-testing` after `/pro-core:pro-dev install` |
| Real database test of the conditional update and a unique constraint on the key | Unavailable in this fixture: the store is in memory. Needs a real engine in the project |
| Mutation score | Unavailable: no tool set up. The hand mutation above is the stand-in |

## Residual risk

- Two requests with the same idempotency key in flight at once can both miss the lookup. A unique constraint on the key in the real database closes it. Needs an integration test with two connections.
- A different payload under a reused key is not rejected.
- The key has no expiry policy.
- Billing's own handling of a duplicate `order.placed` is not tested here.
