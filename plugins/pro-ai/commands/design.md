---
description: Design a language model feature - model and provider choice against the task, prompt and context, structured outputs, tool permissions, agent bounds and voice latency.
argument-hint: '[the feature, the task, the data it touches and the repository involved]'
---

Use the `llm-application-design` skill on `$ARGUMENTS`.

State the task in one sentence and read the repository the arguments point at.
Ask at most four questions and mark every quality bar, latency target and budget the person has not given as UNSET.
Prefer a single call to a workflow and a workflow to an agent until a labelled example set shows otherwise.
Estimate cost with written assumptions and a dated price source.
Never state prices, context sizes or benchmark scores as fact.
For retrieval over documents use `/pro-ai:retrieval`.
For measuring and running the feature use `/pro-ai:evals`.
Dispatch the `ai-reviewer` agent on the finished design.
