# Locking and isolation

Return to [SKILL.md](SKILL.md) for the rules.

## What isolation promises

Do not assume.
Write down the anomaly you must prevent, then check which level prevents it on this engine.

| Anomaly | Example |
| --- | --- |
| Dirty read | Reading a value another transaction has not committed |
| Non-repeatable read | The same row read twice returns different values |
| Phantom | The same range read twice returns different rows |
| Lost update | Two read-modify-write cycles overwrite each other |
| Write skew | Two transactions each check a rule then write different rows that together break it |

Levels and names differ per engine.
PostgreSQL defaults to read committed and offers repeatable read (snapshot) and serializable.
SQL Server defaults to read committed with locking and offers `READ_COMMITTED_SNAPSHOT` (RCSI) and snapshot isolation.
MySQL InnoDB defaults to repeatable read.
Check current documentation for the exact guarantees of the version in use.

## Choosing

- Read committed with row versioning (RCSI on SQL Server, the PostgreSQL default behaviour) stops readers blocking writers.
  It does not stop lost updates.
- Fix lost updates with an atomic update (`SET qty = qty - 1 WHERE qty > 0`), optimistic concurrency with a version column or an explicit row lock (`SELECT ... FOR UPDATE`).
- Use snapshot or serializable only for a stated anomaly and be ready to retry on serialization failure.
- Raising the isolation level is a last resort.
  It trades correctness for contention and retries.

## Lock escalation and blocking

SQL Server can escalate many row or page locks to a table lock.
A long scan that updates many rows can block every other writer.
Reduce it with smaller batches, a better index so fewer rows are touched and row versioning for readers.
Check current documentation before changing escalation settings.

PostgreSQL DDL needs strong locks.
A queued `ALTER TABLE` waits behind a long transaction and then blocks every query behind it.
Set `lock_timeout`, retry the statement and look for idle-in-transaction sessions first.

## Deadlocks

A deadlock is two transactions each holding what the other needs.
The engine kills one.
Read the evidence rather than guessing.

- SQL Server: the deadlock graph (extended events `xml_deadlock_report` or the system health session) names both statements, the resources and the victim.
- PostgreSQL: the server log prints the processes, the statements and the lock they waited on for every detected deadlock, which is always logged as an error.
  `log_lock_waits` separately logs any wait longer than `deadlock_timeout`, which helps find the blocker before a deadlock happens.
- MySQL: `SHOW ENGINE INNODB STATUS` prints the latest deadlock.

Common root causes and fixes:

| Cause | Fix |
| --- | --- |
| Two code paths update the same rows in different order | One agreed order, for example by primary key |
| Missing index makes an update lock a wide range | Add the index so only target rows lock |
| Foreign key checks lock parent rows | Index the foreign key column, shorten the transaction |
| Read then write in one transaction | Take the write lock first or use an atomic update |

Always add a bounded retry for the deadlock victim error.
A deadlock fixed in code still happens under rare timing.

## Long transactions

A transaction held open across a remote call, a user prompt or a retry loop holds locks and blocks vacuum or log truncation.
Keep transactions to database work only.
Alert on transaction age.
In PostgreSQL an old transaction also holds back cleanup of dead rows across the database.

## Checks that can fail

- A concurrency test runs two sessions through the interleaving that causes the anomaly and asserts the invariant holds.
- A test that runs the two code paths in opposite order fails with a deadlock before the lock-order fix and passes after.
- Lock-wait and deadlock counts are alerts, so a regression is seen in production.
