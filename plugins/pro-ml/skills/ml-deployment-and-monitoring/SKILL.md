---
name: ml-deployment-and-monitoring
description: Use to release and run a predictive ML model - "deploy the model", "batch or online inference", "model registry", "promote a model", "shadow deployment", "canary release", "roll back the model", "data drift", "concept drift", "model monitoring", "delayed labels", "retraining trigger", "feature store", "inference cost", "runbook for the model" - covering serving mode, registry and promotion, shadow and canary, rollback, drift and performance monitoring, retraining and its risks and ownership. Predictive ML only. Not for framing and data (ml-problem-framing-and-data), experiments and validation (ml-experiments-and-validation), generic CI/CD, infrastructure or observability (pro-platform), LLM serving or RAG (pro-ai) or a "what is drift" definition question.
---

# ML deployment and monitoring

## Overview

A model in production is a data pipeline that decays.
Its inputs change, its labels arrive late and its owners move on.
This skill chooses the serving mode, controls promotion and rollback and sets up monitoring that notices decay before customers do.
Generic CI/CD, infrastructure and observability are `pro-platform`.
LLM and RAG serving are `pro-ai`, a separate plugin.

## When to use

- A validated model needs to reach users.
- A model is live and nobody watches its inputs or its results.
- Someone proposes automatic retraining.
- A new model version needs a safe rollout and a way back.
- Inference cost or latency is a concern.

## When to stay quiet

A definition of drift, a CSS change, a SQL question or a RAG chatbot question needs none of this.
Answer it in a line.
Framing, leakage and features are `ml-problem-framing-and-data`.
Metrics, slices and model cards are `ml-experiments-and-validation`.

## Evidence collection

1. Read the serving code, the batch job or scheduler, the registry or artifact store config, the feature code used at serving and any dashboards or alert rules.
2. Find the model card and the threshold chosen at validation.
3. Ask at most four questions: how fresh predictions must be, how fast true labels arrive, who is on call for the model and what a bad prediction costs.
4. Mark any latency, availability or cost target the person did not give as UNSET.
   Never invent service-level numbers, prices or drift thresholds.
   A drift threshold is chosen from the model's own history and labelled as a starting point.

## Procedure

1. Pick the serving mode from freshness and volume ([serving-and-release.md](serving-and-release.md)): batch, online or both.
2. Register the model with its code commit, data version, metrics, threshold and card and promote by alias or tag rather than by copying files.
3. Release in steps: shadow, then canary, then full, each with a pass condition and a rollback ([serving-and-release.md](serving-and-release.md)).
4. Log inputs, outputs and the model version for every prediction, within the privacy limits set at framing.
5. Monitor in three layers: pipeline health, input drift, then outcome quality as labels arrive ([drift-and-retraining.md](drift-and-retraining.md)).
6. Decide the retraining trigger and what must pass before a retrained model replaces the live one.
7. Write the runbook and name the owner.
8. Estimate inference cost with the person's real volumes and label it an estimate.

For a model that behaves differently live, a silent upstream change, monitoring with late labels or an online comparison, read [skew-and-incident-diagnosis.md](skew-and-incident-diagnosis.md).

## Decision criteria

- Batch is the default when predictions can be a day old.
- A release without a tested rollback is not a release.
- A model with no named owner does not go live.
- Drift alerts must lead to a stated action or they are noise.
- Retraining on a schedule is a policy with risks, not a safety net.

## Worked example

Fictional company Kestrel Freight scores shipments for late delivery and shows the score to dispatchers each morning.
Freshness need: once a day.
Mode: a nightly batch job that writes scores to a table, no online service.
Registry: the validated model is registered with its commit, data version and threshold and given the alias `champion`.
Release: the new version runs in shadow for two weeks writing to a second table, dispatchers see only the old one and the team compares score distributions and, as labels land, precision at the dispatch capacity.
Monitoring: row counts and null rates per feature each night, a population stability check per feature against the training window and precision at capacity once deliveries close.
Rollback: repoint the alias at the previous version and rerun the last night's batch.
Owner: the logistics data team, named in the runbook.

## A difficult case

Labels arrive 90 days after the prediction, so quality cannot be measured for a quarter.
Do not wait.
Monitor input drift and the score distribution now, estimate quality with the methods that need no labels as a clearly labelled proxy and sample cases for early manual labelling.
Set the retraining trigger on drift plus a calendar review and say plainly that quality is unmeasured until labels land.

## Failure modes

- Online serving chosen when a nightly batch would do.
- Promotion by copying a file, with no record of which model ran when.
- A release with no shadow or canary step and no rollback.
- Serving features computed by different code from training.
- Monitoring only latency and errors while the inputs shift.
- Drift alerts with no owner or action.
- Automatic retraining that learns from the model's own decisions and drifts further.
- No log of the model version per prediction, so incidents cannot be traced.
- Inference cost never estimated before launch.

## Verification

- The registry entry links code, data, metrics, threshold and card.
- A rollback was exercised in a non-production environment and the steps are in the runbook.
- Shadow or canary pass conditions were written before the release.
- The monitoring list names each signal, its owner, its alert and the action.
- Model version, input snapshot and output are logged per prediction.
- The cost estimate shows its volume assumptions and is labelled an estimate.

## Output

A deployment note: serving mode and reason, registry and promotion path, release steps with pass conditions, rollback, monitoring table, retraining policy with risks, cost estimate and the runbook with the owner.
Hand pipeline CI, infrastructure and dashboards to `pro-platform` (`infrastructure-and-delivery`, `reliability-and-observability`).
Sources are in [sources.md](sources.md).
