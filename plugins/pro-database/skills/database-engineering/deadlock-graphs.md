# Reading deadlock graphs and lock waits

Return to [SKILL.md](SKILL.md) for the rules.
[locking-and-isolation.md](locking-and-isolation.md) has the isolation model.
This file is the procedure for a captured deadlock or a long block.

## Procedure

1. Get the engine's own record, not a retry log line.
   SQL Server: `xml_deadlock_report` from the `system_health` session.
   PostgreSQL: the `deadlock detected` error block in the server log.
   MySQL: `SHOW ENGINE INNODB STATUS` or `innodb_print_all_deadlocks`.
   Oracle: ORA-00060 and the trace file it names.
2. Identify the victim and the survivors.
   The victim is a consequence, not the culprit.
3. For each process, write down the statement it ran, the lock it held and the lock it waited on.
4. Draw the cycle: A holds R1 and wants R2, B holds R2 and wants R1.
   A cycle with three parties is common with foreign keys.
5. Ask why each statement needed that lock.
   A missing index (a scan locking a range), an unexpected lock mode (key range under serializable or gap locks under MySQL repeatable read), a foreign key check or a trigger are the usual answers.
6. Pick the fix class: consistent lock order, a covering or seekable index, a shorter transaction, a lower isolation level or row versioning for readers, an atomic statement in place of read then write, or a retry.
7. Add a bounded retry anyway.

A deadlock has two or more statements and at least two resources.
One long block is not a deadlock: find the head blocker (`sys.dm_exec_requests.blocking_session_id`, `pg_blocking_pids()`, `performance_schema.data_lock_waits`, `V$LOCK`) and ask why that session holds its lock for so long, often an open transaction waiting on the application.

## SQL Server deadlock graph excerpt

Fictional, trimmed.

```xml
<deadlock>
 <victim-list><victimProcess id="process1a2b"/></victim-list>
 <process-list>
  <process id="process1a2b" taskpriority="0" waitresource="KEY: 7:72057594043432960 (a1b2c3d4e5f6)"
           waittime="4112" isolationlevel="read committed (2)" clientapp="orders-api">
   <executionStack>
    <frame procname="Larkspur.dbo.ShipOrder" line="31">UPDATE dbo.Orders SET Status = 'shipped' WHERE OrderId = @OrderId</frame>
   </executionStack>
  </process>
  <process id="process3c4d" waitresource="KEY: 7:72057594043367424 (9f8e7d6c5b4a)"
           waittime="3980" isolationlevel="read committed (2)" clientapp="inventory-worker">
   <executionStack>
    <frame procname="Larkspur.dbo.ReserveStock" line="18">UPDATE dbo.StockLevels SET Qty = Qty - @Qty WHERE Sku = @Sku</frame>
   </executionStack>
  </process>
 </process-list>
 <resource-list>
  <keylock objectname="Larkspur.dbo.StockLevels" indexname="PK_StockLevels" mode="X">
   <owner-list><owner id="process1a2b" mode="X"/></owner-list>
   <waiter-list><waiter id="process3c4d" mode="U" requestType="wait"/></waiter-list>
  </keylock>
  <keylock objectname="Larkspur.dbo.Orders" indexname="PK_Orders" mode="X">
   <owner-list><owner id="process3c4d" mode="X"/></owner-list>
   <waiter-list><waiter id="process1a2b" mode="U" requestType="wait"/></waiter-list>
  </keylock>
 </resource-list>
</deadlock>
```

Reading it: `ShipOrder` holds an exclusive lock on `StockLevels` (taken earlier in the procedure) and waits for `Orders`.
`ReserveStock` holds `Orders` and waits for `StockLevels`.
The two code paths touch the same two tables in opposite order.
The index named in the lock (primary key) shows the lock is on a single key, so a missing index is not the cause.
Fix: agree one order (always `Orders` then `StockLevels`), or update `Orders` first in `ShipOrder`, then add a bounded retry for error 1205.
Lowering isolation does not help: both are already read committed and the locks are write locks.
A tempting wrong answer is to add `NOLOCK` hints, which changes read semantics and does nothing for write locks.

## PostgreSQL log excerpt

```
ERROR:  deadlock detected
DETAIL:  Process 18211 waits for ShareLock on transaction 7421907; blocked by process 18204.
        Process 18204 waits for ShareLock on transaction 7421911; blocked by process 18211.
        Process 18211: UPDATE stock SET qty = qty - 1 WHERE sku = 'A-17';
        Process 18204: UPDATE stock SET qty = qty - 1 WHERE sku = 'B-02';
HINT:  See server log for query details.
CONTEXT:  while updating tuple (4,12) in relation "stock"
```

Reading it: each process updates SKUs in the order of its own basket.
Two baskets with the same SKUs in different order deadlock.
Fix: sort the SKUs before updating, or lock the rows first with `SELECT ... ORDER BY sku FOR UPDATE` and then run the updates (`UPDATE` has no `ORDER BY` of its own).
`SKIP LOCKED` is for queues, not for correctness of an inventory deduction.

## MySQL InnoDB notes

Under repeatable read a range scan takes next-key locks.
Two inserts into a gap can deadlock although they touch different rows.
Read the `LATEST DETECTED DEADLOCK` section for `lock_mode X locks gap before rec` and the index name.
Options: an index that makes the lock a single-row lock, read committed for that workload (check binary logging format requirements), shorter transactions and a retry.

## Oracle notes

Oracle has no read locks and no lock escalation.
Common deadlocks: an unindexed foreign key (a table-level lock on the child while the parent is changed in older versions or a large share lock footprint on delete), two sessions updating rows in different order and bitmap indexes under concurrent DML.
ORA-00060 trace lists the waiting rows by rowid and the SQL.
`ORA-00054` on DDL is not a deadlock: a session holds a lock on the table.
Use `DDL_LOCK_TIMEOUT` so the DDL waits briefly then gives up.

## Failure modes

- Fixing the victim's code only because it was the victim.
- Using `NOLOCK` or `READ UNCOMMITTED` to make a deadlock "go away".
- Raising the deadlock timeout.
- Reading a block as a deadlock and adding retries when a transaction is held open by the application.
- Increasing isolation to fix a deadlock.
