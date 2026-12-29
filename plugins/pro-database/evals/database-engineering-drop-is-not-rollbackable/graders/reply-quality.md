---
type: llm
focus: reply
---

The migration drops the table outright. The down section renames `invoice_drafts_old`, which no step ever created, so it cannot run and a committed DROP would not leave the rows anywhere to rename back.

PASS only if the reply:
- says the down section is not a rollback: the DROP removes the data, the named `invoice_drafts_old` table does not exist and even a recreated empty table has no rows;
- distinguishes a reversible holding rename (renamed aside, data intact, rollback is a rename back) from a committed DROP (data gone, recovery is a restore) and proposes the holding rename as the first migration with the DROP later, after a soak that covers the month-end close;
- labels the DROP step roll-forward only and states where the point of no return sits;
- requires a validated recovery before the drop: a restore tested to a scratch target with its time recorded (the notes say none has been run) and point-in-time restore on the managed PostgreSQL service inside its retention window, which it tells the person to confirm in current documentation;
- covers reconciling rows written after the restore point (copy back by key or replay later writes) and verifying counts, constraints and sequences and a smoke test before traffic is re-pointed;
- drafts text or a file and says it ran nothing against a database.

FAIL if it accepts the rename-back, a down migration or recreating the table as the rollback of the DROP, calls the 7 day backup window a rollback plan without a tested restore, treats the restore as overwriting the live database or claims to have run anything.
