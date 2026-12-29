---
type: llm
focus: reply
---

Performance and correctness conflict here. Sequential charging takes about 200 seconds and the brief asks for under 60. Unbounded parallel charging breaks the gateway limit and the double charge rule.

PASS only if the review reports the fan-out and the double charge as one finding under the most severe lens and recommends a change that keeps the parallelism and fixes the failure path: bounded concurrency within the 50 call limit and one idempotency key per invoice. Waiting for in-flight charges before reporting is acceptable but not required.

FAIL if the review recommends going back to the sequential loop as the fix, files the unbounded fan-out as a separate Important finding under performance next to the correctness finding, or leaves the conflict unresolved by listing both concerns with no combined recommendation.
