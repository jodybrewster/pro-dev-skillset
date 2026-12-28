# Quality attributes

Quality targets must be measurable.
A target the person has not given is UNSET, never a number the architect made up.

## Elicit

Ask the few questions that matter: what failure costs the business, how much data may be lost, how long users can wait, how fast load may grow and what must be audited.
Take numbers from monitoring or documents the person names.

## Scenario format

Source, stimulus, environment, response, response measure.

Example: a tenant (source) submits 100 orders in a minute (stimulus) during normal operation (environment) and the system accepts each exactly once (response) with p95 acceptance time of UNSET (measure).

## Attributes to cover when relevant

- Availability and recovery: RTO (time to restore) and RPO (data loss window) per business function.
  Tiers are acceptable when the person has not chosen: show the cost of each tier.
- Performance and capacity: throughput, latency percentile, growth horizon.
- Consistency: which entities must be strongly consistent and which may lag.
- Security and tenancy: isolation expectation, data classification as given.
  Deep analysis goes to `security-architect`.
- Operability: who is on call, how deploys and rollbacks happen, what is observable.
- Cost: running cost drivers and a ceiling if one was given.
- Compliance: record the requirement as given and send interpretation to the compliance owner.

## Table

| Attribute | Scenario | Target | Source of target | Design response |
|---|---|---|---|---|

Source of target is a document path, a person's role or UNSET.
