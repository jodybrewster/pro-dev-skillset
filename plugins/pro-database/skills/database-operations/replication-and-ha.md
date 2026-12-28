# Replication and high availability

Return to [SKILL.md](SKILL.md) for the rules.

## What each tool is for

| Mechanism | Protects against | Does not protect against |
| --- | --- | --- |
| Backup with point-in-time restore | Bad delete, corrupt deploy, ransomware | Fast failover |
| Synchronous replica in the same region | Node or zone loss with no data loss | Region loss, bad delete |
| Asynchronous replica or geo-replica | Region loss with some data loss | Bad delete, which replicates |
| Read replica | Read load | Anything, unless promoted |
| Multi-region writes | Region loss with low failover time | Conflicts and bad deletes |

State which failure each piece is there for.
A design that lists replication as its recovery plan has no plan for human error.

## Synchronous or asynchronous

- Synchronous: a commit waits for the replica.
  RPO can be zero.
  Write latency includes the round trip and a replica outage can stall writes unless the engine degrades gracefully.
- Asynchronous: the primary does not wait.
  RPO equals the lag at the moment of failure.
  Measure lag over time and under load, since average lag hides peaks.
- Pick by the RPO the owner states.
  When RPO is UNSET, say so.

## Failover

For each setup, find and write down:

- Trigger: automatic or manual and who decides.
- Detection time and the time to promote or switch, from the documentation and from drills.
  Check current documentation for service targets and treat them as targets, not measurements.
- How applications find the new primary: endpoint or listener name, DNS time to live, connection retry behaviour.
- What happens to in-flight transactions and to connections in pools.
- Failback: how the old primary rejoins and how split-brain is prevented.
- Data loss on forced failover with async replication: who accepts it and how it is reconciled.

An application that caches the resolved address or has no retry on transient errors turns a short failover into a long outage.
Test it in a drill.

## Read replicas and lag

- Reads from a replica can be stale.
  Code that writes then reads must read from the primary or wait for the replica to catch up.
- Alert on lag against a threshold the application can tolerate.
- A long query on a replica can conflict with replay on some engines and stall or cancel.
  Check current documentation for the engine settings.
- Do not treat a read replica as a standby unless failover to it is tested.

## Per engine pointers

- Azure SQL: zone redundancy, active geo-replication and failover groups.
  Check current documentation for tier support and failover group behaviour.
- SQL Server on a virtual machine: Always On availability groups with sync or async replicas.
- PostgreSQL: streaming replication with sync or async standbys, logical replication for selective copies and managed high availability offerings.
- MySQL: asynchronous or semi-synchronous replication and group-based options.
- Cosmos DB: multiple regions with a configurable consistency level.
  With multi-region writes, conflicts resolve by last-writer-wins on a path or by a custom policy.
  Decide the resolution policy per container before turning writes on and check current documentation for the supported policies.
  Test automatic failover priority and what the client does when the preferred region is gone.
- MongoDB: replica sets with an election on primary loss.
  Write concern and read concern decide durability and staleness.
- Neo4j: clustering in supported editions with a leader and followers.
  Check current documentation for edition support.

## Review questions

- Is the target RTO and RPO met by the topology on paper and has a drill shown it?
- Is any component a single point of failure: one region, one key vault, one DNS name, one pooler?
- Who has the authority to fail over and is it written in the runbook?
- What does the application do during the switch?
- How is a regional failover of the app and the database kept in step?
