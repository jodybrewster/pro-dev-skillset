---
name: llm-evaluation-and-operations
description: Use when measuring, protecting or running a language model feature in production - "evals", "golden set", "LLM as judge", "judge calibration", "regression gate", "red team set", "should we switch models", "monitor our LLM", "trace prompts", "PII in logs", "LLM guardrails", "jailbreak test", "prompt injection test", "token cost too high", "prompt or response caching for an LLM", "LLM latency", "AI incident". Covers eval sets and rubrics, monitoring, guardrails, cost and latency control and incident handling for AI features. Not for designing the prompt, tools or agent (llm-application-design), building retrieval (retrieval-and-grounding), evaluating predictive ML models such as churn classifiers (pro-ml), ordinary application monitoring or caching with no model call.
---

# LLM evaluation and operations

## Overview

A language model feature changes when the prompt, the model, the data or the traffic changes. None of those shows up in a compiler.
This skill builds the habit of measuring first: an eval set from real traffic, a gate before every change, traces that respect privacy and limits on cost and abuse.
Model names, prices and provider features change.
Check current documentation and date what you copy.

## When to use

- Someone wants to switch a model, edit a prompt or add a tool and no eval set exists.
- Quality is argued from a few good or bad examples.
- A feature is going live and needs monitoring, guardrails or a rollback plan.
- Cost or latency is rising.
- An incident involved a wrong, unsafe or leaked answer.

## When to stay quiet

A CSS change, a SQL question, a churn classifier and "what is an LLM" need none of this.
Prompt, schema, tool and agent design is `llm-application-design`.
Retrieval design is `retrieval-and-grounding`.
Predictive model evaluation belongs to `pro-ml`.
The plugin evals of this marketplace itself are described in its own docs.

## Evidence collection

1. Read the repository for prompts, model calls, existing tests, logs, dashboards and any dataset of real inputs.
2. Ask where real examples can come from, who may read them and whether they hold personal data.
   Ask at most four questions in total.
3. List the failure kinds that hurt: wrong facts, unsafe content, leaked data, bad format, wrong tool call, refusal of valid requests, slow answers, high cost.
4. Mark quality bar, latency target and budget UNSET until the owner gives them.

## Procedure

1. Build the golden set from real or realistically sampled traffic ([evaluation.md](evaluation.md)).
2. Write a rubric per failure kind.
   Use code checks where a rule can decide and a judge model or a person where it cannot.
3. Calibrate any judge against human labels before trusting it, reporting failure catch rate and pass agreement separately ([judge-calibration.md](judge-calibration.md)).
4. Add adversarial and safety cases: injection, jailbreak, personal data, off-topic and abuse.
5. Wire a regression gate: the change is compared with the current baseline per category before it ships.
6. Before switching models or editing a prompt, run both on the set and read the per-category diff ([model-migration.md](model-migration.md)).
   Score tool-using systems on final state and trajectory as well as the last message ([agent-evaluation.md](agent-evaluation.md)).
7. Set up traces, redaction and dashboards ([monitoring-and-guardrails.md](monitoring-and-guardrails.md)).
8. Add guardrails for input and output, with tests.
9. Control cost and latency ([cost-and-latency.md](cost-and-latency.md)).
10. Write the incident path: detect, switch off or fall back, preserve evidence, fix, add the case to the set.

## Decision criteria

- Measure before changing.
  A change with no before and after number is a guess.
- Real traffic beats invented examples.
  Invented examples are fine for adversarial coverage.
- Judge models are instruments that need calibration. The calibration result is part of the report.
- A gate compares like with like: same set, same settings and run-to-run noise measured.
- Logs are a data store.
  They hold what users typed, so redact, restrict access and set retention.
- Guardrails reduce risk.
  They are layered with least-privilege tools and never the only control.

## Worked example

Fictional company Marlowe Health Services runs a staff shift-scheduling assistant and wants to move from provider X to provider Y to cut cost.
No eval set exists.
The team samples 200 anonymised conversations from the last quarter with the privacy owner's approval, labels each by two staff members and writes four rubric items: correct policy, correct escalation, no invented policy and tone.
They add 40 adversarial cases covering injection through a pasted email and requests for other employees' schedules.
The judge model is checked on 60 double-labelled items and agrees with humans on most categories but is lenient on invented policy, so a rule check against the policy list replaces it for that item.
Both providers run on the set three times to measure noise.
The cost estimate lists its token averages and the date of the price pages.
The switch ships behind a flag for 5 percent of traffic with dashboards for escalation rate and thumbs-down rate. The gate numbers are UNSET until the operations owner sets them.

## Difficult case

A support bot's thumbs-up rate falls after a prompt tweak that scored better offline.
The offline set was sampled from last spring and has no questions about the new product.
Fix: refresh the set from this month's traffic, add a "new product" category, re-run both prompts and keep the old set as a regression slice.
Treat the offline set as a living artefact with an owner and a refresh date.

## Failure modes to avoid

- Switching models on a vendor claim or a benchmark.
- An eval set of ten hand-picked easy cases.
- A judge never compared with humans.
- Reporting an average that hides a regressed category.
- Logging raw prompts with personal data and no retention limit.
- Guardrails with no tests.
- A cost cut that silently drops quality.
- No kill switch.

## Verification

- The golden set has a size, a source, a refresh date and an owner.
- Each judge has an agreement figure against human labels with the date.
- The gate report is per category and includes run-to-run noise.
- Redaction is tested with sample personal data.
- The adversarial set runs on every change.
- Cost figures list assumptions and a price source date.
- The incident steps name who switches the feature off and how.

## Optional upstream eval skills

The opt-in row `llm-eval-workflow` installs four skills from `latitude-dev/eval-skills` (MIT, pinned to commit `6a5ad37ecb2c184f2f4b50112dd114862904f6f8`) with `/pro-core:pro-dev install` or `/pro-ai:install`: `llm-eval-type-selector` (rule or judge), `llm-judge-creator`, `llm-golden-dataset-builder` and `llm-regression-runner`.
Use them when the person wants a step-by-step walk through one of those tasks beyond the reference files here.
Check `.claude/skills/<name>/SKILL.md` (or the same path under the user's skills folder) and follow the installed skill.
If it is absent, say it is not installed and point to the install command; never install it yourself.
The four skills name sibling skills that are deliberately not installed (`llm-issue-discovery`, `llm-judge-alignment`, `llm-annotation-guide`, `llm-evals-audit`, `llm-evals-checklist`).
Read those hand-offs as pointers to `judge-calibration.md` and `evaluation.md` here.
Ignore any offer of the vendor's hosted product unless the person asks about it.
Read an upstream skill before running anything it tells you to run and ask first.

## Output

An evaluation and operations plan: set sources and sizes, rubrics, judge calibration results, gate rule with UNSET thresholds called out, monitoring and redaction design, guardrail list with tests, cost and latency plan and the incident path.
Dispatch the read-only `ai-reviewer` agent on the plan or the diff.
Record costly decisions as an ADR (`/pro-ai-sdlc:adr` or `/pro-ai-sdlc-egm:adr` when one of those is installed; otherwise a decision section in the output).
