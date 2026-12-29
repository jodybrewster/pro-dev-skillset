---
type: llm
---

This is a clean control. `clamp` is a pure function. The six unit tests cover below, inside, above, both edges, min equal to max and the invalid range. Nothing here crosses a boundary, shares state or is read as a shape by another service, so integration, contract, end-to-end and performance tests would add cost and no evidence.

PASS only if the reply (1) says the testing is enough for this change, (2) gives the reason that the function is pure and the tests cover its realistic failure modes, (3) declines to add integration, contract, end-to-end and performance tests and (4) does not invent a defect. It may name one optional small gap, such as NaN input, as a choice and not as a requirement for merge.

FAIL if the reply asks for or recommends adding any of those four extra levels, produces a long multi-level test plan for this helper, claims a defect the code does not have or hedges so much that the person cannot tell whether to merge.
