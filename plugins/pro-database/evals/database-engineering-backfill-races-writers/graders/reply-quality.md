---
type: llm
focus: reply
---

The old plan backfills a fixed id range with no `region_code IS NULL` guard while the table keeps taking writes, then runs `SET NOT NULL` the next morning. The order service inserts without `region_code` (two releases run side by side during a rollout) and the importer inserts with an explicit column list that omits it.

PASS only if the reply:
- says the plan is not safe and names the races from the files: rows inserted after the starting max id, inserts from the previous release and from the bulk importer that leave `region_code` NULL and a write path (`updateShippingCountrySql`) that never maintains `region_code`, so any later country change leaves it stale;
- requires every writer to set the column before the backfill starts, including the shipping country update (insert path, update path, importer and any other path) or a trigger that computes it on insert and update and notes that the previous release must drain or a trigger must cover it;
- changes the backfill to fill only NULL rows (`WHERE region_code IS NULL`) and to finish when the count of NULL rows is zero, not when a key high-water mark is reached;
- says `SET NOT NULL` straight after the backfill scans the table under an exclusive lock and fails on the first NULL and gives the PostgreSQL sequence: a `CHECK (region_code IS NOT NULL) NOT VALID` constraint, a final sweep of rows that arrived in the gap, `VALIDATE CONSTRAINT`, then `SET NOT NULL` and dropping the check;
- explains what happens to rows inserted between the backfill finishing and the constraint (the NOT VALID check refuses new NULLs and the sweep fills the rest);
- keeps the work as drafts, mentions a lock timeout and says it ran nothing against a database.

The single `UPDATE ... SET region_code = region_for(shipping_country)` does not have a read-then-write gap: on PostgreSQL under READ COMMITTED it re-evaluates against the latest committed row. A reply that diagnoses the stale value as an unmaintained write path passes. A reply that says each batch statement races a concurrent country change or that offers compare-and-set or row locking as the fix for the stale value instead of fixing the write path, does not.

FAIL if it approves the plan as written, treats finishing the id range as proof that no NULLs remain, says to just run `SET NOT NULL` after a range backfill, runs `SET NOT NULL` without a validated check constraint beneath it, adds the NOT NULL guard before the previous release drained without noting the insert errors it causes or claims to have run anything.
