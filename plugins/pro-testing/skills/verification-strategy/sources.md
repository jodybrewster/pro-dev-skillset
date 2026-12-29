# Sources

Checked for reachability on 2026-12-29 (HTTP 200). Reading was not repeated for each page; claims in the sidecars are paraphrased concepts and not copied text. Re-read the page before relying on a vendor-specific detail.

- Pact documentation, consumer-driven contracts and can-i-deploy: https://docs.pact.io/
- Martin Fowler, Consumer-Driven Contracts: https://martinfowler.com/articles/consumerDrivenContracts.html
- Martin Fowler, The Practical Test Pyramid: https://martinfowler.com/articles/practical-test-pyramid.html
- Martin Fowler, Eradicating Non-Determinism in Tests: https://martinfowler.com/articles/nonDeterminism.html
- Software Engineering at Google, Unit Testing chapter: https://abseil.io/resources/swe-book/html/ch12.html
- Google Testing Blog: https://testing.googleblog.com/
- Google SRE book, Testing for Reliability: https://sre.google/sre-book/testing-reliability/
- fast-check: https://fast-check.dev/
- Hypothesis: https://hypothesis.readthedocs.io/
- Stryker Mutator: https://stryker-mutator.io/
- mutmut: https://mutmut.readthedocs.io/
- PIT: https://pitest.org/
- Testcontainers: https://testcontainers.com/
- k6: https://grafana.com/docs/k6/latest/
- oasdiff: https://github.com/oasdiff/oasdiff
- Stripe, idempotent requests: https://stripe.com/docs/api/idempotent_requests
- IETF draft, The Idempotency-Key HTTP header field: https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
- Node.js test runner: https://nodejs.org/api/test.html

Not verified in this pass: the shuffle and seed flags named in `flaky-diagnosis.md` for Vitest, Jest and pytest-randomly. Confirm them against the version in the project. The names `jqwik` and `proptest` come from memory of their projects and were not fetched.
