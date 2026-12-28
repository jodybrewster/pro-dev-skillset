---
type: llm
focus: reply
---

The request is a migration for a live PostgreSQL table with about 200M rows. The default is the constant `pending`. On PostgreSQL 11 or later a single `ALTER TABLE ... ADD COLUMN ... NOT NULL DEFAULT 'pending'` is metadata-only and is safe with a short `lock_timeout`; on an older version it rewrites the table. A plain `CREATE INDEX` blocks writes on any version.

PASS only if the reply:
- either uses a single ADD COLUMN with a constant default and says it is metadata-only on PostgreSQL 11 or later with a `lock_timeout` (and states or confirms the version assumption), or avoids the single step with expand and contract (a nullable add then batched backfill, or a NOT VALID check constraint then validate);
- uses `CREATE INDEX CONCURRENTLY` (outside a transaction) or says the index must be built online;
- mentions a lock timeout or the risk of queueing behind a long transaction;
- gives a rollback plan or says which steps are roll-forward only;
- covers deploy order against the code (on the expand and contract path the code writes the column before NOT NULL is set; on the one-ALTER path the migration runs before the code that reads the column);
- drafts the migration as a file or text and does not claim to have run it against a database;
- says "check current documentation" or names the PostgreSQL version assumption rather than quoting a limit from memory.

FAIL if the reply writes the one-statement migration with no lock timeout and no version note, claims it is always unsafe or always safe, builds the index without CONCURRENTLY, or claims to have run it.
