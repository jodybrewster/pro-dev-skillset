# Incident readiness

## On-call

- One primary and one secondary, with a handover note at each rotation.
- Everyone on the rota has access, has seen the dashboards and can reach the runbooks before their first shift.
- The rota length and size come from the team's own capacity.
  Do not copy a number from another company.
- Track pages per shift.
  A shift that is mostly noise is an alerting bug, so fix the alerts.
- Define who can declare an incident, who leads, who communicates and who can call for help.
- Pager contacts are tested after any change to the rota tool.

## Severity and roles

Define severity by user impact in the team's own words, such as "a core journey is failing for many users" or "degraded with a workaround".
Each severity states who is told, how often updates go out and whether leadership is paged.
During an incident one person leads, one person communicates and the others work the problem.
The lead does not debug.

## Runbooks

A runbook is for the person woken at night.
It holds, in order:

1. The symptom and the alert that points here.
2. The first check and the expected result.
3. Safe mitigations with their commands, for example roll back, scale up, fail over, disable a flag.
4. How to confirm the mitigation worked.
5. Who to call next.
6. What not to do.

Rules:

- Every page-level alert links one runbook.
- Commands are copy-ready and say what they change.
- A runbook is tested by someone other than its author at least once and after every material change to the service.
- Rollback steps point at the pipeline path, as in [ci-cd.md](../infrastructure-and-delivery/ci-cd.md).
- Whether to ship a fix forward is a release decision, so point at `/pro-ship:ship`.

## Game days

- Pick one failure: a dependency down, a bad deploy, a region loss, an expired certificate.
- Write the hypothesis first: what should happen and who should notice.
- Run in a safe environment first, then in production with a small blast radius and a stop condition once the team is ready.
- Record what the team expected and what happened.
- Each gap becomes a ticket with an owner.
- Repeat after the fixes.

## Postmortems

- Blameless: the question is how the system allowed the failure.
  Name roles, not people.
- Write within a few days while memory is fresh.
- Contents: summary, impact in user terms, timeline, how it was detected and by whom, what made it worse, what went well, root causes and action items with owners and dates.
- Distinguish contributing factors from one root cause.
  Most incidents have several.
- Action items are specific, owned and tracked to done.
  "Be more careful" is not an action.
- Share widely so other teams learn.
- Hand the facts to `/pro-ai-sdlc:incident` (or `/pro-ai-sdlc-egm:incident`) when one of those is installed.
  That command interviews, preserves evidence outside git, scans for credentials and writes the incident record together with a new intent and a regression test plan.
  Do not duplicate it here.

## Detection and communication

- Time to detect matters as much as time to fix.
  Record who or what noticed the failure first.
- A status page or channel update is a communication step with a named owner.
- Customer-facing wording is written by a person, not drafted automatically from logs.

## Readiness checklist

- Rota with primary and secondary and tested contacts.
- Severity scale and role definitions written down.
- A runbook for each page-level alert.
- A game day scheduled or held in the last planning period.
- Postmortem template in use.
- Actions from the last three incidents closed or dated.
