# Testing fixture: an order service with three defects

A fictional order service, pure Node 22, no install, no network.
It backs the `verification-strategy` skill in `pro-testing` and its worked plan.

| Folder or file | What it is |
|---|---|
| `buggy/` | The service with three defects: a retry that creates a duplicate order, a race on stock, a renamed event field |
| `fixed/` | The same service with each defect fixed |
| `store.mjs`, `consumer.mjs`, `contract-check.mjs`, `contracts/` | Shared: an in-memory store whose calls yield, the billing consumer, a small contract checker and the file billing owns |
| `existing.test.mjs` | The weak suite. It passes on both variants |
| `regression.test.mjs` | The tests that close the gaps. They fail on `buggy/` and pass on `fixed/` |
| `variant.mjs` | Picks `buggy` or `fixed` from `FIXTURE_VARIANT` (default `fixed`) |

```
FIXTURE_VARIANT=buggy node --test tests/fixtures/testing/existing.test.mjs
FIXTURE_VARIANT=buggy node --test tests/fixtures/testing/regression.test.mjs
FIXTURE_VARIANT=fixed node --test tests/fixtures/testing/regression.test.mjs
node --test tests/unit/testing-fixture.test.mjs
```

The unit test runs both variants and checks that every regression test fails on the buggy one for its stated reason.
