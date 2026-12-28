---
name: reliability-and-observability
description: Use to design or review reliability and observability - "SLO", "SLI", "error budget", "burn rate alert", "OpenTelemetry", "tracing", "trace context across a queue", "sampling", "cardinality", "alert on symptoms", "dashboard", "on-call", "runbook", "game day", "postmortem", "capacity plan", "backup and restore drill", "disaster recovery drill". Chooses SLIs from user journeys, never invents a target (marks it UNSET and asks) and hands incident records to /pro-ai-sdlc:incident. Not for pipelines, IaC or manifests (infrastructure-and-delivery), cost trade-offs (finops), database backup specifics (pro-database database-operations), the release go or no-go (pro-ship ship) or a one-line "what is an SLO" question.
---

# Reliability and observability

## Overview

This skill decides how a team will know a service is healthy and what it does when the service is not.
It covers service-level objectives, telemetry, alerting, incident readiness, capacity and recovery drills.
Every target comes from the person or a document they name.
A target nobody gave is UNSET and the skill asks for it.

## When to use

- A service has no SLO or an alert nobody trusts.
- Telemetry is being added or fixed: traces, metrics, logs, propagation, sampling.
- A dashboard, an on-call rota, a runbook or a game day is being planned.
- An incident has closed and the follow-up needs a shape.
- A capacity forecast or a restore drill is due.

## When to stay quiet

A definition question ("what is an SLO") needs two sentences, not this procedure.
A React bug, a CSS change or a SQL query needs none of it.
Pipeline and cluster design is `infrastructure-and-delivery`.
Cost questions are `finops`.
Database backup mechanics belong to `database-operations` in `pro-database`.
Whether a release goes ahead is `/pro-ship:ship`.

## Evidence collection

1. Read what exists: alert rules, dashboards as code, `otel*.yaml`, runbooks, `docs/` and any incident notes.
2. Identify the user journeys the service supports.
   Ask the person to name the two or three that matter most.
3. Find the telemetry already emitted and where it goes.
4. Ask at most four questions: who gets paged, what a failed journey costs, what the current error rate is (measured) and what the team can sustain on call.
5. Record any target the person has not given as UNSET.
   Never invent an availability number, a latency threshold, an RTO, an RPO or a traffic forecast.

## Procedure

1. Pick SLIs from journeys, then draft an SLO sentence with the target left UNSET until given ([slos-and-alerting.md](slos-and-alerting.md)).
2. Derive the error budget and the burn-rate alert shape from that target.
   Without a target, give the structure and stop.
3. Check telemetry covers each SLI and propagates context across every hop, including queues ([opentelemetry.md](opentelemetry.md)).
4. Page on symptoms users feel.
   Send causes to dashboards and tickets.
5. Check readiness: on-call, runbooks, game days, postmortems ([incident-readiness.md](incident-readiness.md)).
6. Plan capacity and recovery drills with labelled assumptions ([capacity-and-recovery.md](capacity-and-recovery.md)).

## Decision criteria

- An SLI measures what a user experiences, not what a machine does.
- An alert that cannot name the action a person takes is a dashboard.
- A page means a human must act now.
  Anything that can wait until morning is a ticket.
- Sampling and cardinality are decisions with a cost, so record the reason.
- A backup that has not been restored is a hope, not a recovery plan.
- Measured numbers and estimates are labelled differently every time.

## Worked example

Fictional service Tidewell Checkout lets shoppers pay for baskets.
The person names one journey: a shopper submits payment and gets a confirmation.
SLI: the share of payment submissions that return a confirmation within a threshold, counted at the load balancer.
Target and threshold: UNSET.
The skill asks the product owner for both and shows the page and ticket alert structure that follows once they exist.
Findings from the repo: the only alert is `cpu > 80%` for five minutes (`alerts.yaml:3`), which fires on batch jobs and misses a failing payment provider.
Remediation: replace it with a burn-rate alert on the SLI and keep CPU on a dashboard.
Tracing: the confirmation email is sent from a queue consumer and spans end at the queue.
Inject the trace context into message headers and extract it in the consumer.
Verify by finding one trace that spans web, queue and worker.

## Difficult case

The team wants "four nines" because a competitor says so.
Do not adopt it.
Ask what the journey's failure costs, show how small the monthly error budget would be at that figure and check whether a dependency's own commitment allows it.
Record the answer as the target or leave it UNSET.

## Failure modes to avoid

- A made-up target to fill a template.
- Alerting on CPU, memory or queue depth alone and calling it monitoring.
- A dashboard with forty panels and no question it answers.
- Traces that stop at a queue.
- Unbounded label values on metrics.
- A runbook nobody has run.
- A restore drill that restores to the same place and checks nothing.

## Verification

- Each SLI maps to a journey and a measurement source.
- Each target is given by a person or says UNSET.
- Each page-level alert names a symptom, an owner and a first action.
- A trace crosses every hop of the main journey.
- Each runbook has been followed once by someone other than its author.
- Estimates are marked as estimates.

## Output

SLO sheet, alert set, telemetry gaps, dashboard outline, readiness checklist or drill plan, as the task needs.
After an incident hand the facts to `/pro-ai-sdlc:incident` (or `/pro-ai-sdlc-egm:incident`) when one of those is installed, which writes the record and the regression plan.
For an independent pass use the `platform-reviewer` agent through `/pro-platform:reliability`.
Sources are in [sources.md](sources.md).
Read on demand: [incident-diagnosis-and-postmortems.md](incident-diagnosis-and-postmortems.md) for diagnosing an incident from partial evidence and writing a postmortem that produces actions.
