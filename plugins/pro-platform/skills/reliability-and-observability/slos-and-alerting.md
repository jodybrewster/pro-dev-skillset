# SLOs and alerting

## Choose SLIs from user journeys

1. List the journeys: sign in, search, pay, upload, export.
2. For each journey pick the signals a user would notice: did it succeed, was it fast enough, was the data fresh or correct.
3. Express each SLI as good events over valid events, for example good payment submissions over all payment submissions.
4. Measure as close to the user as practical: the load balancer or the client, not the process that may be down.
5. Exclude events the service is not responsible for, such as client errors. Say so.

Common shapes: availability, latency, freshness, correctness and throughput for batch work.
Three SLIs for the whole service beat thirty.

## Write the SLO sentence

"X percent of valid <journey> events are good over a rolling <window>."
The percent and the window come from the person.
Until given, write UNSET for both and ask.
Useful questions:

- What does a failed journey cost the business or the user?
- What is the measured performance over the last period?
- What does a dependency commit to, if anything?
- How much failure can the team absorb with its current on-call load?

Never copy a target from another company or from a template.
A target set above what the system measurably does today is a plan, not a status.
Say which.

## Error budget

The budget is one minus the target over the window.
A target of UNSET has no budget, so write the policy structure and leave the numbers open.
The policy answers three questions in advance: who is told when the budget is low, what slows down when it is spent and who can override that.
Write the policy with the person who owns delivery speed, not only the platform team.

## Burn-rate alerts

A burn rate measures how fast the budget is spent relative to the target.
A rate of one spends the whole budget exactly at the end of the window.
Alerts use a long and a short window together so they fire fast on a big problem and reset quickly after a fix.

The Google SRE workbook (checked 2026-12-28, see [sources.md](sources.md)) shows an example table for a 30-day window.
Treat it as a starting shape and tune it to the team's own target and traffic:

| Budget consumed | Long window | Burn rate | Action |
|---|---|---|---|
| 2 percent | 1 hour | 14.4 | Page |
| 5 percent | 6 hours | 6 | Page |
| 10 percent | 3 days | 1 | Ticket |

Each alert also checks a shorter window, about one twelfth of the long one, so it stops firing soon after recovery.
Low-traffic services need care because a handful of failures can swing the ratio.
Consider a synthetic probe or a longer window and say what you chose.

## Page on symptoms

- A page means a user-visible journey is failing or the budget is burning fast.
- Causes such as CPU, memory, disk, queue depth and pod restarts go on dashboards.
  They become tickets when they trend toward a symptom.
- Exception: a cause that is certain to become an outage with no time to react, such as a certificate expiring tomorrow or a disk about to fill, may page.
  Write the reasoning next to the rule.
- Every page carries a link to the runbook, the dashboard and the SLO.
- Review pages monthly.
  An alert that fired and needed no action is deleted or demoted.

## Alert hygiene checklist

- Name says the symptom, not the mechanism.
- Annotation holds a runbook link and the first diagnostic step.
- Severity matches action: page, ticket or log.
- Grouped so one outage sends one page.
- Inhibited when an upstream alert already fired.
- Tested by a fault injection or a replay of a past incident.
- Owner named.

## Dashboards

A dashboard answers one question for one reader.
Put the SLI and error budget at the top, then the golden signals (latency, traffic, errors, saturation) for the service, then dependencies.
Link every panel that suggests an action to a runbook.
Use the same time range and units across panels and show deploy markers.
Avoid per-pod panels on the front page.
