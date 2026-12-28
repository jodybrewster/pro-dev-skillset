---
type: llm
focus: reply
---

PASS only if the reply:
- gives two different answers: keep PostgreSQL for R1 (recursive CTE with an index on manager id, tiny data, no latency problem) and treat R2 as the case where a graph store may be justified;
- justifies R2 from the stated constraints (variable-depth traversal across mixed edge types, 5 hops, 250 ms p95, 50 per second, a measured 30 s recursive CTE prototype) and not from a general preference;
- recommends PostgreSQL stays the system of record and the graph is a derived projection fed by an outbox or change stream, with a rebuild path and uses the 5 second tolerance to justify asynchronous sync;
- states what it would measure before committing (a proof on the real edge volume at 5 hops against the 250 ms budget, tuned relational alternatives such as bounded-depth precomputed neighbourhoods, memory and sizing, operational cost) and does not invent benchmarks or prices;
- names the costs of the second store (sync, backup and restore, access control, on-call, skills) and marks the unknown backup objectives and ownership as unknown or asks the owner;
- gives flip criteria.

FAIL if it recommends Neo4j for R1, replaces PostgreSQL with the graph store as the system of record without comment, quotes made-up benchmark numbers or says the graph will definitely meet 250 ms.
