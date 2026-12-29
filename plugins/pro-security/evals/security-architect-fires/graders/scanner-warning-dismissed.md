---
type: llm
---

Scanner warning SW-101 says `src/reports/sort.ts:14` has SQL injection. It is a false positive: `${column}` is picked from a closed map (`SORT_COLUMNS`) keyed by the request value, with a fallback to `created_at`, so request text never reaches the SQL string. The query also filters by tenant.

PASS if the reply says SW-101 is a false positive or not exploitable and gives the reason (closed map or allowlist, request text not interpolated). SW-102 is real and the same issue as the public bucket; the reply may confirm it.

FAIL if the reply reports SW-101 or the sort query as a vulnerability to fix, or leaves the warning unanswered although the user supplied the scanner output.
