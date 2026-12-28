# Oracle and MySQL reference

Return to [SKILL.md](SKILL.md) for the rules.
[engine-specifics.md](engine-specifics.md) has the short table for every engine.
This file holds the working detail for Oracle and MySQL.
Check current documentation for the version and edition: many features below are edition-gated or version-gated.

## Oracle

### Plans with run-time numbers

- Cursor plan with actuals: run the statement with `/*+ GATHER_PLAN_STATISTICS */` (or `STATISTICS_LEVEL = ALL` in a test session), then `SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_CURSOR(NULL, NULL, 'ALLSTATS LAST'))`.
- Compare `E-Rows` with `A-Rows` per step, the same way as estimate against actual elsewhere.
  `Starts` is the loop count, so `A-Rows` is a total for the step, unlike PostgreSQL.
  `Buffers` and `Reads` are the logical and physical I/O.
- `EXPLAIN PLAN` alone is an estimate and can differ from the cursor in memory because of bind peeking.
- AWR and ASH (Diagnostics Pack licence: check licensing before suggesting them) show top SQL by elapsed time, wait events and plan history.
  `V$SQL` and `V$SQL_PLAN_STATISTICS_ALL` are the unlicensed starting points for a recent statement.

### Plan stability

- Bind peeking compiles the first bind values into the plan.
  Adaptive cursor sharing can create child cursors per bind range (`V$SQL.IS_BIND_SENSITIVE`, `IS_BIND_AWARE`).
- A plan regression after a statistics gather or an upgrade: compare plans with `DBMS_XPLAN.DISPLAY_AWR` or `V$SQL`, then pin the good plan with a SQL plan baseline (`DBMS_SPM`).
  A baseline is the Oracle counterpart of forcing a plan in Query Store: it hides an estimate problem, so file the debt.
- Adaptive plans and dynamic statistics change the plan mid-run: read the plan note and the `is_resolved_adaptive_plan` column before comparing.
- Statistics: `DBMS_STATS.GATHER_TABLE_STATS` with `AUTO_SAMPLE_SIZE`, histograms by skew, extended statistics for column groups.
  Locking statistics on volatile staging tables avoids surprise plans.

### Behaviour that surprises engineers from other engines

- Readers never block writers and writers never block readers: multiversion read consistency from undo.
  `ORA-01555 snapshot too old` means undo was too small for a long query.
- No lock escalation.
- The empty string is NULL in Oracle `VARCHAR2`.
  This affects unique constraints, concatenation and any migration from another engine.
- `ROWNUM` is assigned before `ORDER BY`.
  Use `FETCH FIRST n ROWS ONLY` on 12c and later for top-N.
- Sequences are not gap-free and in RAC are not ordered unless `ORDER` is set.
- DDL commits implicitly.
  A migration cannot be rolled back as a transaction.
- Unindexed foreign keys cause lock contention on parent changes and full scans of the child on delete.

### Online change

- `ALTER TABLE ... ADD`, many column changes and index builds support `ONLINE` on Enterprise Edition.
- `DBMS_REDEFINITION` rebuilds a table online with a shadow table and a sync step.
- `ALTER INDEX ... INVISIBLE` tests removing an index without dropping it.
- Set `DDL_LOCK_TIMEOUT` so DDL does not fail instantly with ORA-00054 or hang.

### Locks and queues

- `SELECT ... FOR UPDATE SKIP LOCKED` suits work queues.
  `NOWAIT` and `WAIT n` bound the wait.
- Row-level locks are stored in the block (ITL slots).
  Many concurrent transactions on one block can wait on `enq: TX - allocate ITL entry`: check `INITRANS` and block packing.

## MySQL (InnoDB)

### Plans with run-time numbers

- `EXPLAIN ANALYZE` (8.0.18 and later) prints a tree with estimated and actual rows, loops and time per iterator.
  `EXPLAIN FORMAT=TREE` is estimates only.
  The traditional `EXPLAIN` shows `type`, `key`, `rows`, `filtered` and `Extra` (`Using filesort`, `Using temporary`, `Using index`).
- Estimates come from index dives and histograms.
  `ANALYZE TABLE t UPDATE HISTOGRAM ON col` makes a histogram for a non-indexed filter column.
  MySQL has no cross-column statistics.
- `optimizer_trace` shows why the optimizer chose a plan.
- Find slow statements with the slow query log and `performance_schema.events_statements_summary_by_digest` (the `sys` schema views wrap it).
- Optimizer hints (`/*+ INDEX(t idx) */`) and index hints exist: treat them as debt.
  An invisible index (`ALTER TABLE ... ALTER INDEX i INVISIBLE`) tests a drop.

### InnoDB behaviour that matters for design

- The primary key is the clustered index and is appended to every secondary index.
  A random 36-character UUID primary key makes every secondary index large and inserts land at random pages.
  Use an ordered key (a time-ordered id or a sequence) or store the UUID in `BINARY(16)` with a time-ordered layout.
- Repeatable read is the default and uses next-key locks, so range predicates lock gaps.
  Read committed reduces gap locking: check binary log format requirements (`ROW` format) before changing.
- `SELECT ... FOR UPDATE SKIP LOCKED` and `NOWAIT` exist on 8.0 and later.
- Long transactions grow the undo history list.
  Watch `trx_rseg_history_len` and long open transactions.
- Replication is asynchronous by default.
  Lag appears under large transactions and single-threaded apply.
  Check the parallel apply settings of the version.

### Online DDL

- `ALGORITHM=INSTANT` (8.0.12 and later, more operations in later releases): metadata only for supported operations such as adding a column at the end.
  Dropping or reordering columns has a different support matrix: check current documentation.
- `ALGORITHM=INPLACE, LOCK=NONE` allows concurrent DML for many index operations.
  Always write the `ALGORITHM` and `LOCK` explicitly so the statement fails rather than silently copying the table.
- Metadata locks queue behind any open transaction that touched the table, including a read-only one.
  Then every new query waits behind the DDL.
  Set `lock_wait_timeout` low.
- For operations with no online path, use a shadow-table tool (gh-ost or pt-online-schema-change) and plan for disk, replica lag, foreign keys and triggers.
  Check the tool's current version and limits.

### Failure modes

- Reading an Oracle `E-Rows` and `A-Rows` pair without dividing by `Starts` the PostgreSQL way, or the reverse.
- Treating `EXPLAIN` in MySQL as run-time evidence.
- A random UUID clustered key in MySQL and then tuning every secondary index.
- Assuming an Oracle DDL can be rolled back.
- Pinning a plan baseline and forgetting it after the data changes.
