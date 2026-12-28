---
description: Design or review SLOs, OpenTelemetry instrumentation, alerting, dashboards, incident readiness, capacity plans and recovery drills. Targets nobody gave stay UNSET and are asked for.
argument-hint: '[service, journey, alert file or the reliability question]'
---

Use the `reliability-and-observability` skill on `$ARGUMENTS`.

Read the alert rules, telemetry config and runbooks the arguments point at.
Choose SLIs from user journeys and never invent a target, an RTO, an RPO or a traffic forecast: write UNSET and ask.
Label estimates as estimates and keep measured numbers apart.
For an independent pass, dispatch the `platform-reviewer` subagent with only the target and the scope.
After an incident hand the facts to `/pro-ai-sdlc:incident` (or `/pro-ai-sdlc-egm:incident`) when one of those is installed.
Pipelines, manifests and IaC are `/pro-platform:delivery`.
Cost questions are `/pro-platform:finops`.
Database backup specifics belong to `database-operations` in `pro-database`.
