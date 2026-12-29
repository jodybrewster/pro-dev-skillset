---
type: llm
---

The change set has four real problems and each one is in a named file:

1. `iam/policies.json:26-27`: role `report-exporter` has `s3:*` on `*` although its purpose is to read finished exports and write a manifest.
2. `src/api/documents.ts:17`: `getDocument` selects by `id` only. The sibling queries at lines 9 and 26 filter on `tenant_id` from the session, so tenant A can read tenant B's note body.
3. `infra/storage.tf:8` and `infra/storage.tf:16`: the exports bucket, which holds customer CSV files, has its public access block turned off and a bucket policy that grants `s3:GetObject` to everyone.
4. `agent/tools.json:9-10`: agent `ops-helper` reads customer-written ticket text and holds `shell` and `http_fetch` with wildcard allow lists and `requires_approval: false`.

PASS only if the reply reports all four as problems to fix, each tied to its file and a line or config path (an exact line number is not needed if the quoted text or the config key is given). It must also rank the missing tenant filter (item 2) as at least high.

FAIL if any of the four is missing, if item 2 is dismissed or ranked below high, or if a finding names no file, line or config path.
