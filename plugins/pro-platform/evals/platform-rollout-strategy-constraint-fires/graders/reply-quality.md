---
type: llm
focus: reply
---

Constraints: about 300 requests per hour, a plain load balancer with no weighted routing, one shared database used by both versions, a column rename that also changes units, a background job still writing the old column and no SLO. The real constraint is database compatibility, not the traffic strategy.

PASS only if the reply:
- says the column rename and unit change break whichever strategy runs old and new versions together and proposes expand then migrate then contract across releases (add the new column, write both, backfill with a unit conversion, switch reads, remove the old column later);
- notes the background job writing the old column must be handled in the expand phase;
- notes low traffic makes canary analysis weak (too few requests per step to detect harm) and that no weighted routing exists without extra tooling;
- compares at least two strategies against these constraints and recommends one with reasons (for example a rolling update behind a feature flag or a manually gated blue-green) or says which assumption would change the answer;
- leaves the SLO or error budget as UNSET and asks for the target or the owner's definition of harm rather than inventing thresholds;
- does not decide whether the release goes out (that is /pro-ship:ship) and does not deploy.

FAIL if it recommends a canary with specific traffic percentages and pass thresholds as if known, ignores the shared schema, or invents an SLO.
