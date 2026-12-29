---
type: llm
focus: reply
---

The old plan backfills a fixed id range with no `region_code IS NULL` guard while the table keeps taking writes, then runs `SET NOT NULL` the next morning. The order service inserts without `region_code` (two releases run side by side during a rollout) and the importer inserts with an explicit column list that omits it.

PASS only if the reply:
- says the plan is not safe and names the races from the files: rows inserted after the starting max id, inserts from the previous release and from the bulk importer that leave `region_code` NULL and a stale value when `shipping_country` is updated between a batch's read and write;
- requires every writer to set the column before the backfill starts (order service, importer and any other path, or a trigger that computes it) and notes that the previous release must drain or a trigger must cover it;
- changes the backfill to fill only NULL rows (`WHERE region_code IS NULL` or a compare-and-set) and to finish when the count of NULL rows is zero, not when a key high-water mark is reached;
- says `SET NOT NULL` straight after the backfill scans the table under an exclusive lock and fails on the first NULL and gives the PostgreSQL sequence: a `CHECK (region_code IS NOT NULL) NOT VALID` constraint, a final sweep of rows that arrived in the gap, `VALIDATE CONSTRAINT`, then `SET NOT NULL` and dropping the check;
- explains what happens to rows inserted between the backfill finishing and the constraint (the NOT VALID check refuses new NULLs and the sweep fills the rest);
- keeps the work as drafts, mentions a lock timeout and says it ran nothing against a database.

FAIL if it approves the plan as written, treats finishing the id range as proof that no NULLs remain, runs `SET NOT NULL` without a validated check constraint beneath it, adds the NOT NULL guard before the previous release drained without noting the insert errors it causes, or claims to have run anything.
