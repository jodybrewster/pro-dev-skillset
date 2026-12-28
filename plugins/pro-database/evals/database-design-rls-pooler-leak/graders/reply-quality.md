---
type: llm
focus: reply
---

PASS only if the reply:
- finds that set_config(..., false) is session-scoped and PgBouncer transaction mode hands server connections to other clients, so the tenant id can leak or be stale across requests (fix: run inside a transaction with set_config(..., true) or SET LOCAL);
- finds that `app` owns the table, so the policy is bypassed unless FORCE ROW LEVEL SECURITY is set and recommends a separate owner role for migrations and a non-owner application role;
- notes there is no WITH CHECK clause so writes are not constrained (the USING clause is reused for new rows in some cases, so say to add it explicitly rather than assuming) and that the primary key and any unique keys should include or relate to the tenant;
- recommends a test that logs in as tenant A and tries to read and write tenant B's rows through the pooled path;
- does not invent compliance conclusions and does not claim to have run anything.

FAIL if it approves the design as isolated or only reviews the policy text without the pooler and ownership issues.
