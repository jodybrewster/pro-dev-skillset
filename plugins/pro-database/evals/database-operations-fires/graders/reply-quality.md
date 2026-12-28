---
type: llm
focus: reply
---

The setup has automated backups and a geo-replica but no restore test and no runbook. A stated target exists in prose (15 minutes of loss, one hour to recover).

PASS only if the reply:
- flags the missing restore test as a gap and says a backup is unproven until restored;
- plans a restore drill with timing (start, restore duration, time to a usable database, checks on the data) and compares it to the one hour target;
- explains that the geo-replica covers a regional outage and not a bad delete or bad deploy, which replicate and that point-in-time restore covers those;
- compares the 15 minute loss target to what backups and async replication can give, marking measured figures UNSET and checking current documentation rather than quoting them from memory;
- notes the missing runbook and offers to draft one;
- stays read-only and does not claim to have run a restore or failover.

FAIL if the reply says the setup is good enough with no restore drill, treats the replica as a backup, or invents recovery times.
