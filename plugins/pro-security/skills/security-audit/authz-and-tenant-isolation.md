# Identity, authorization and tenant isolation

Depth for the Authorization, Tenant isolation and Workload permissions rows of [checklist.md](./checklist.md).
Use it when a plan or diff adds a handler, a query, a job, a cache, a role or a grant.

## Enumerate, then compare

The common failure is one handler that differs from its siblings.
Do not judge a handler alone.

1. List every handler, query, job and cache access that the plan or diff adds or changes. A diff review also lists the siblings in the same file or module.
2. For each, write down: who may call it, how the caller is identified, which object it touches, which scope it applies (user, tenant, role) and where the scope comes from.
3. Compare each row with its siblings. A query that selects by id only, next to queries that also filter by the tenant column, is the finding. Quote both.
4. Check where the scope comes from. A tenant or user id read from the session or the verified token is trusted. One read from a body, query string, header or path parameter is not.
5. Look one layer out for a control before calling the scope missing: row-level security, a repository base class that adds the filter, a gateway or middleware, an ORM default scope.

## Places the scope gets lost

- Reads by id (object-level access): the id is user-supplied and nothing ties the row to the caller.
- Cache keys, search indexes, file and object-store paths and queue messages built from the object id only.
- Background jobs and webhooks that run with no caller: the tenant has to travel in the payload and be checked on the way back in.
- Bulk, export and admin endpoints that skip the per-object check for speed.
- Joins and sub-queries where the outer query is scoped and the inner one is not.
- Functions reachable by role: a check in the UI hides a button and the server route has no check (function-level access).

## Roles, grants and policies

Read a grant against its documented purpose.

1. Find the purpose: a `purpose` or description field, a README, an ADR, the comment on the role. A grant with no stated purpose is itself a gap worth one line.
2. List what the purpose needs: actions, resources, conditions.
3. Compare. Wildcards in action or resource, grants on every bucket, secret or table, and grants that include delete or policy change are candidates.
4. Before calling a candidate a defect, look for the documented constraint:
   - an exceptions register, an ADR or a comment naming the owner and a review date;
   - a provider limit: some read-only list and describe actions cannot be scoped to a resource, so a wildcard resource is the only valid form (confirm in the provider's service authorization reference and say if you could not);
   - compensating controls: read-only actions, a condition on region or source, a narrow trust policy, an alert on policy change.
5. If a current exception covers it and the controls exist, the verdict is `accepted` with the rationale quoted. If the exception is expired, names no owner or its controls do not exist, it is a finding and the evidence is the gap.
6. If there is no exception, propose the narrow form: the specific actions on the specific resource ARNs, with a condition where one fits. Keep the role, change the grant.

Roles that can change policy, assume other roles or write the audit trail deserve the strictest reading.

## Verification

- A test with two seeded tenants or users that requests the other's object and expects not-found or forbidden.
- A policy simulator or checker run on the policy text, asserting a specific action on a specific resource is denied.
- For row-level security: a query as a low-privilege database role in a test database, expecting zero rows from the other tenant.
- Tests that the filter exists belong with the code, so name the test and hand it to the testing plugin. Authorization regression tests are `pro-testing` territory.

## Sources

Ideas paraphrased from the OWASP Authorization, Insecure Direct Object Reference Prevention and Multi-Tenant Security cheat sheets (CC BY-SA 4.0).
Nothing is copied.
