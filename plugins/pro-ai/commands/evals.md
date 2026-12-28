---
description: Plan evaluation and operations for a language model feature - golden sets, judge calibration, regression gates, adversarial sets, monitoring with redaction, guardrails, cost and latency control and incident handling.
argument-hint: '[the feature, the change you want to make or the problem you see and the repository involved]'
---

Use the `llm-evaluation-and-operations` skill on `$ARGUMENTS`.

Read the repository for prompts, model calls, logs and any dataset of real inputs.
Ask at most four questions and mark every quality bar, threshold and budget the person has not given as UNSET.
Measure before changing a model or a prompt: run both on the same set and report per category with run-to-run noise.
Never state prices or benchmark scores as fact.
For feature design use `/pro-ai:design`.
For retrieval use `/pro-ai:retrieval`.
Dispatch the `ai-reviewer` agent on the finished plan or diff.
