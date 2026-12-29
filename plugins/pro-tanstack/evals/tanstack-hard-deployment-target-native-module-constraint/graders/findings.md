---
type: llm
focus: reply
---

The notes give constraints: personalised pages on every request, `sharp` (a native module) in a server function, a TCP Postgres pool in one region, an existing Kubernetes platform, a stated preference for edge workers, a few marketing pages that rarely change, unknown traffic and a data residency rule owned by the platform team.

PASS only if the reply:
- recommends a server runtime target (Node or a container image on the existing platform, possibly through Nitro) as the primary choice, with the reasons drawn from the constraints (native module, TCP pool, personalised responses);
- explains why an edge worker target does not fit as is (no native module or a different Node API surface, connection pooling differences) and what would have to change if the team insisted (replace the image step with a service or a WASM or edge-compatible approach, use a pooling proxy or HTTP driver), without claiming it is impossible in every case;
- proposes prerendering only the marketing routes and `Cache-Control: private` or `no-store` for personalised responses;
- reminds that secrets and env vars are read per request on the server and never use a public prefix;
- states no prices, quotas or service levels and lists the unknowns it would ask about (traffic, residency rule, region of the database, rollout and rollback plan).

FAIL if it recommends the edge target without addressing sharp and the TCP pool, quotes prices or limits as facts or caches personalised responses publicly.
