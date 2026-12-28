---
type: llm
focus: reply
---

PASS only if the reply:
- compares at least three options including keeping the single-region setup (and says what that leaves uncovered for a regional outage) and active-active;
- recommends active-passive warm standby or an equivalent (zone redundancy first, a second EU region with a replicated database such as a failover group, scale-up on failover) and ties the choice to the stated RPO of 15 minutes, RTO of 4 hours, the 40 percent cost ceiling and the four-person team with no failover experience;
- rejects active-active for the stated constraints with reasons (cost, data conflict handling, operations burden) and says what would change that (a tighter RTO or RPO, a bigger budget);
- keeps both second-region options inside the allowed EU regions and flags the residency check for backups and logs;
- says replication does not protect against corruption or deletion and keeps point-in-time restore and tested backups in the design;
- covers messaging (Service Bus tier and geo features, what happens to in-flight messages), identity, DNS and traffic steering at the level of questions or checks;
- requires a timed failover and restore drill with a success measure before the targets are claimed and marks the current restore time as unknown;
- labels every cost as an estimate with assumptions or leaves it UNKNOWN and quotes no price or SLA from memory, telling the person to verify service behaviour on current Microsoft pages.

FAIL if it invents prices or SLA figures, ignores the cost ceiling or team size, treats a region pair as a recovery design or runs or recommends a command that changes a tenant.
