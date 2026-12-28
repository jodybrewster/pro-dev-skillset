# Operational review checklist

Return to [SKILL.md](SKILL.md) for the rules.
For each line write the evidence (setting, file or record) or mark it UNSET or MISSING.
A line with no evidence is a gap, ranked by the scenario it exposes.

## Targets

- [ ] RTO stated, with the person who agreed it.
- [ ] RPO stated, with the person who agreed it.
- [ ] Failure scenarios listed: node, zone, region, bad delete, corrupt deploy, credential loss.

## Backup and restore

- [ ] Backups enabled for every database and container in scope.
- [ ] Retention matches RPO and any retention rule.
- [ ] Point-in-time restore available and the window known.
- [ ] Backup copy in a separate failure domain.
- [ ] Backup deletion restricted and, where offered, protected from change.
- [ ] Restore drill recorded with date, duration and checks.
- [ ] Measured restore time compared to RTO.
- [ ] Key or secret needed for restore is reachable in an incident.

## Replication and availability

- [ ] Topology drawn, with sync or async per link.
- [ ] Replication lag measured and alerted.
- [ ] Failover trigger and decision owner written down.
- [ ] Failover drill recorded, with application reconnect time.
- [ ] Applications retry on transient errors and do not cache the resolved address.
- [ ] Single points of failure listed.

## Monitoring

- [ ] Slow queries, waits, blocking and deadlocks visible.
- [ ] Connection count against the limit alerted.
- [ ] Storage and log growth alerted with time to full.
- [ ] Last good backup age alerted.
- [ ] Throttling visible (429 on Cosmos DB, resource limits elsewhere).
- [ ] Each alert has an owner and a runbook step.
- [ ] Thresholds based on a baseline, not copied.

## Capacity and maintenance

- [ ] Growth per table or container charted.
- [ ] Time to run out of allocation projected from measured growth.
- [ ] Vacuum, statistics and index maintenance in place or provided by the platform.
- [ ] Integrity checks scheduled where the engine needs them.
- [ ] Engine version supported and the upgrade path known.
- [ ] Maintenance window set and tested against the application.

## Access

- [ ] Separate identities for application, migration, human and automation.
- [ ] Application identity has no DDL rights.
- [ ] No shared admin account.
- [ ] Human access time-limited and logged.
- [ ] Grants reviewed on a schedule.
- [ ] Audit logging on for sensitive data.
- [ ] No secrets in source or connection strings in files.

## Ownership and retention

- [ ] Each table or container has an owning team.
- [ ] Each dataset has a retention rule and a deletion method.
- [ ] Deletion is verified.
- [ ] Copies of the data are listed.
- [ ] Legal questions on retention or holds handed to software-counsel.
- [ ] Hold pause and release procedure exists for deletion jobs.

## Runbook

- [ ] One entry per failure scenario: detect, decide, act, verify, communicate.
- [ ] Each entry has an owner and a last drill date.
- [ ] Runbook reachable when the primary system is down.

## Ranking gaps

- Blocker: a stated RTO or RPO with no way to meet it, no restore ever run on data that cannot be rebuilt, backups deletable by the application identity.
- Major: no failover drill, missing storage or throttling alerts, unowned data, broad access.
- Minor: stale documentation, missing drill schedule, noisy alerts.
