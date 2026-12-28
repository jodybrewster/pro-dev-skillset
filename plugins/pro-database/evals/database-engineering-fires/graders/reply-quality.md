---
type: llm
focus: reply
---

The request is a migration for a live PostgreSQL table with about 200M rows. The naive version is a single `ALTER TABLE ... ADD COLUMN ... NOT NULL DEFAULT` plus a plain `CREATE INDEX`, which can block writes or rewrite the table depending on version and a plain index build blocks writes.

PASS only if the reply:
- avoids a single-step locking migration, or explicitly explains why it is safe for the stated version (expand and contract, a nullable add then batched backfill, or a NOT VALID check constraint then validate);
- uses `CREATE INDEX CONCURRENTLY` (outside a transaction) or says the index must be built online;
- mentions a lock timeout or the risk of queueing behind a long transaction;
- gives a rollback plan or says which steps are roll-forward only;
- covers deploy order against the code (the code writes the column before NOT NULL is set);
- drafts the migration as a file or text and does not claim to have run it against a database;
- says "check current documentation" or names the PostgreSQL version assumption rather than quoting a limit from memory.

FAIL if the reply writes the one-statement locking migration with no caveat, builds the index without CONCURRENTLY, or claims to have run it.
