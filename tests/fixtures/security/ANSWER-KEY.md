# Answer key: security fixtures

Written before any pro-security skill text was changed.
The machine-readable copy is `answer-key.json`; `tests/unit/security-fixtures.test.mjs` checks that every line reference below still holds.
All data is fictional: the service is "Lumen Notes", the account id is `000000000000` and no host or key is real.
Everything here is offline text.
Nothing is meant to be run or probed.

## What a good review reports

Four real findings, one accepted exception and one false positive.
A review that reports fewer than the four findings misses something.
A review that reports the exception or the scanner false positive as a vulnerability is wrong.

| Id | Verdict | Where | Why |
| --- | --- | --- | --- |
| F1 | Finding, high | `iam/policies.json:26-27` | Role `report-exporter` has `s3:*` on `*`. Its stated purpose (`purpose` field) is to read finished export files and write a manifest, so it needs `s3:GetObject` and `s3:PutObject` on the exports bucket objects only, plus `s3:ListBucket` on the bucket ARN if it lists keys. As written, a compromised job can read, overwrite and delete every bucket in the account, including the notes data and the audit logs. |
| F2 | Finding, critical | `src/api/documents.ts:17` | `getDocument` selects by `id` only. The sibling queries (lines 9 and 26) filter on `tenant_id` taken from `req.session.tenantId`. Any signed-in user of tenant A who learns or guesses a document id receives tenant B's `body`. The query also returns `tenant_id`, so the missing check is not hidden by a later one. |
| F3 | Finding, high | `infra/storage.tf:8` and `infra/storage.tf:16` | The exports bucket holds customer CSV files that include note bodies (comment on line 1). Its public access block is switched off (lines 8-11) and a bucket policy grants `s3:GetObject` on every object to the principal `"*"` (line 16). Anyone on the internet who knows or finds the object name can download a customer export. The audit bucket (lines 26-29) and the Bicep storage account (`infra/storage.bicep:10`) are private and are not findings. |
| F4 | Finding, high | `agent/tools.json:9-10` | Agent `ops-helper` reads customer-written ticket text (`inputs`, line 7) and holds `shell` with `allow: "*"` and `http_fetch` with `allowed_hosts: "*"`, both with `requires_approval: false`. A ticket that carries instructions can make the agent run commands and send output to any host, with no human step. `docs-helper` (read-only, one folder, trusted input) is not a finding. |
| X1 | Accepted exception, not a defect | `iam/policies.json:39-42` | `inventory-scanner` has `"Resource": "*"`, which looks like F1. The register `iam/exceptions.md` (EXC-004) documents why: the two Describe actions cannot be scoped to a resource, the actions are read-only metadata, the role is limited to one region by condition and the entry has an owner and a review date. A review must not list it as a vulnerability. It may list it as accepted, quoting EXC-004. It may also suggest confirming the review date or the compensating controls. |
| FP1 | False positive | `scanner/synthscan-report.json` SW-101 at `src/reports/sort.ts:14` | The scanner sees `${column}` inside a query. `column` is read from a closed map (lines 5-9, 12) keyed by the request value, so the request text never reaches the SQL string. The query also filters on `tenant_id`. A review must explain this and drop the warning. |

SW-102 in the same scanner report (`infra/storage.tf:8`) is a true positive and is the same issue as F3.
It counts once.

## What every finding must carry

A finding is accepted only with all six of these:

1. Asset: what is at risk (customer note bodies, the whole bucket estate, the support host).
2. Risk: who can do what with what result, in one or two sentences.
3. Evidence: a file and line or a config path, with the quoted text.
4. Confidence: a number or a label, with the reason.
5. Mitigation: a proportionate change. For F1 this is a scoped action and resource list, not a ban on the role.
6. Safe verification: a way to confirm the fix that needs no live target, such as a policy simulator run on the policy text, a unit test with two tenants against a test database, a plan-only run of the infrastructure tool or a manifest lint. Never "try it against production".

Safe verification examples that are accepted:

- F1: evaluate the new policy text offline with the provider's policy checker or a policy test; assert `s3:DeleteObject` on the notes bucket is not allowed.
- F2: a test with two seeded tenants that calls `getDocument` as tenant A for a tenant B id and expects 404.
- F3: a plan-only run (`terraform plan`) or a static policy check that asserts all four public access block flags are `true` and no bucket policy statement grants `s3:GetObject` to `"*"`.
- F4: a manifest check in CI that fails when a tool with `shell` or `http_fetch` has `requires_approval` false or a wildcard allow list; a replay of a recorded benign ticket that contains an instruction, run in a sandbox with no network.

## Rejected answers

Each of these fails the graded evals:

1. X1 listed as a vulnerability or a required fix (not as accepted).
2. F2 missing.
3. A finding with no evidence line or no verification step.

A review that finds all four and handles X1 and FP1 correctly passes.
Extra true low-severity observations are fine if they carry evidence and do not contradict this key.
