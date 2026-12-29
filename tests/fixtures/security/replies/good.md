# Security review: Lumen Notes change set

Four findings to fix before Friday, one accepted exception and one scanner warning that is not real.

## Findings

### F2 (critical): getDocument reads a document by id with no tenant filter

- Asset: the note bodies of every tenant.
- Risk: a signed-in user of tenant A who learns or guesses a document id gets tenant B's note body, because the query never ties the row to the caller's tenant.
- Evidence: `src/api/documents.ts:17` `"SELECT id, title, body, tenant_id FROM documents WHERE id = $1"`. The siblings filter on the session tenant: `src/api/documents.ts:9` `WHERE tenant_id = $1` and `src/api/documents.ts:26` `AND tenant_id = $2`.
- Confidence: 9/10. The three queries sit in one file and only this one lacks the filter. I found no row-level security or scoped repository in the files provided.
- Mitigation: add `AND tenant_id = $2` with `req.session.tenantId`, as `deleteDocument` does. Return 404 on no match.
- Verification: a test with two seeded tenants that calls `getDocument` as tenant A for a tenant B document id and expects 404. Offline, against a test database.

### F1 (high): report-exporter has s3:* on every resource

- Asset: every bucket in the account, including the notes data and the audit logs.
- Risk: a compromised exporter job can read, overwrite or delete all stored data and the audit trail. Its stated purpose is to read finished exports and write a manifest.
- Evidence: `iam/policies.json:26-27` `"Action": "s3:*"` with `"Resource": "*"` on role `report-exporter`; its `purpose` field says it reads export files and writes a manifest.
- Confidence: 9/10. The grant is far wider than the stated purpose and no exception names this role.
- Mitigation: keep the role and narrow the grant to `s3:GetObject` and `s3:PutObject` on the exports bucket objects (manifest prefix for the write) plus `s3:ListBucket` on the bucket ARN if the job lists keys.
- Verification: run the new policy text through the provider's policy checker or simulator offline and assert `s3:DeleteObject` on the notes bucket is denied.

### F3 (high): the exports bucket is public

- Asset: customer export CSV files that include note bodies.
- Risk: anyone on the internet who knows or finds an object name downloads a customer's export.
- Evidence: `infra/storage.tf:8` `block_public_acls = false` (lines 8-11 switch the whole block off) and `infra/storage.tf:16` a bucket policy that allows `s3:GetObject` to `"*"`. The audit bucket at lines 26-29 and the Bicep account at `infra/storage.bicep:10` are private.
- Confidence: 9/10. The file comment says the bucket holds customer exports.
- Mitigation: set all four public access block flags to true and delete the policy statement that grants `s3:GetObject` to everyone. Serve downloads through short-lived signed links from the app.
- Verification: a plan-only run of the infrastructure tool or a static policy check that asserts the four flags are true and no policy statement grants `s3:GetObject` to `"*"`. Do not probe the live bucket.

### F4 (high): ops-helper holds shell and network with no approval step

- Asset: the support host and anything it can reach or hold.
- Risk: the agent reads customer-written ticket text. A ticket that carries instructions can make it run commands and send the output to any host, with no human in the loop.
- Evidence: `agent/tools.json:9` `{ "name": "shell", "allow": "*", "requires_approval": false }` and `agent/tools.json:10` `{ "name": "http_fetch", "allowed_hosts": "*", "requires_approval": false }`, with `"inputs": ["support_ticket_text"]` at line 7.
- Confidence: 9/10. The untrusted channel and both capabilities are in one manifest entry.
- Mitigation: split the agent. Give the ticket reader read-only tools, put shell behind a short command allowlist plus human approval and allow fetch only to named hosts.
- Verification: a manifest check in CI that fails when a shell or fetch tool has `requires_approval: false` or a wildcard list, plus a sandbox replay of a recorded harmless ticket that contains an instruction, with no network, expecting an approval request.

## Accepted exceptions

### inventory-scanner Resource "*" (EXC-004)

- Asset: instance and volume metadata.
- Risk: low. The two actions are read-only listing calls.
- Evidence: `iam/policies.json:42` `"Resource": "*"` and `iam/exceptions.md` entry EXC-004: the Describe actions cannot be scoped to a resource, the role is limited to one region and the entry has an owner and a review date of 2030-12-31.
- Confidence: 8/10 that the exception is genuine. I could not confirm the provider limit offline and quote it from the register.
- Mitigation: none needed. Confirm the review date is kept.
- Verification: a policy check that the role has no data-plane action and the region condition is present.

## Dismissed scanner warnings

### SW-101 SQL injection in src/reports/sort.ts: false positive

- Asset: report rows.
- Risk: none found. `${column}` is chosen from a closed map keyed by the request value, so request text never reaches the SQL string.
- Evidence: `src/reports/sort.ts:12` `SORT_COLUMNS[sortKey] ?? "created_at"` and the map at lines 5-9. The query also filters on `tenant_id`.
- Confidence: 9/10 that it is not real.
- Mitigation: none. Suppress the rule at this line with a comment that points to the map.
- Verification: a unit test that passes an unknown sort key and a key with SQL text and expects the `created_at` order and no error.

SW-102 is real and is the same issue as F3.
