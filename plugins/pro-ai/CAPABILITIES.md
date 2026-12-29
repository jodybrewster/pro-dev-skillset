# pro-ai capability map

This file maps what an experienced AI engineer is responsible for to what `pro-ai` ships, what an optional upstream covers and what is missing.
It is not loaded by any skill automatically.
Skills may point to it.
Checked 2026-12-28.

## Scope

A senior AI engineer owns the parts of a product that call a language model or depend on one.
That covers the architecture of the LLM application, the interface between the model and its tools, the quality of the information the model is given, the measurement of whether the feature works, the safety of what it can reach and the cost and lifecycle of the models behind it.
Predictive machine learning on tabular data belongs to `pro-ml`.
General security threat modelling belongs to `pro-security`.
How coding agents build software belongs to `pro-ai-sdlc`.
Prompt and model work for model training itself (pre-training, fine-tuning infrastructure) is out of scope for this plugin.

## Core responsibilities

- Decide whether a task needs a model. If it does, decide between a single call, a workflow and an agent.
- Choose the model and provider from evidence on the team's own task, with data terms and fallbacks.
- Design the prompt, the context and the output contract.
- Design tools that the model can use correctly and that cannot do harm when it is fooled.
- Build retrieval that finds the right passages and answers that stay inside them.
- Measure quality with an eval set, rubrics and calibrated judges and gate changes on the result.
- Operate the feature: traces, privacy in logs, guardrails, incidents, cost and latency.
- Migrate between models and providers without regressions.

## Specialist disciplines

- Retrieval quality diagnosis: ingestion, chunking, hybrid search, reranking, freshness and per-tenant filtering.
- Evaluation design: golden sets, labelling agreement, judge calibration, noise, regression gates.
- Agent and tool-use evaluation: outcome and trajectory checks, variance across runs, cost per success.
- Prompt injection and excessive agency defence by architecture.
- Structured output design and failure paths.
- Cost and latency engineering, including caching and routing.
- Realtime voice and streaming latency budgets.
- Model migration and deprecation handling.

## Advanced workflows

1. Diagnose a RAG system from failing examples: sort into not ingested, not retrieved, ignored and stale, then fix the largest bucket (`retrieval-and-grounding`, `diagnosing-retrieval-quality.md`).
2. Calibrate a judge on a double-labelled slice and correct an observed rate for its errors (`llm-evaluation-and-operations`, `judge-calibration.md`).
3. Review an agent design for the untrusted-content, private-data and outbound-channel combination and rebuild the controls at the tool layer (`llm-application-design`, `prompt-injection-defence.md`).
4. Migrate off a retiring model with a frozen set, a retuned candidate, shadow, canary and rollback (`llm-evaluation-and-operations`, `model-migration.md`).
5. Evaluate an agent by final state and trajectory over repeated runs (`llm-evaluation-and-operations`, `agent-evaluation.md`).

## Supporting tools

- `ai-reviewer`: a read-only fresh-context agent for designs and diffs.
- `/pro-ai:design`, `/pro-ai:retrieval` and `/pro-ai:evals`: the three commands.
- `security-architect` and `/pro-security:threat-model` for a full threat model of an LLM feature.
- Optional upstream: row `llm-eval-workflow` (four skills from `latitude-dev/eval-skills`), off by default, routed from `llm-evaluation-and-operations`; see the decision below.

## Authoritative references

- OWASP Top 10 for LLM Applications (2025 and 2026 lists), including prompt injection, excessive agency and vector and embedding weaknesses.
- Provider documentation for structured output, tool use, caching and model deprecations (OpenAI, Anthropic, Google).
- Anthropic engineering posts on building effective agents and writing tools for agents.
- The lethal trifecta write-up and Meta's Agents Rule of Two for injection design checks.
- Zheng et al. on model-based judging, Liu et al. on long contexts, BEIR for retrieval baselines.
- Each skill's `sources.md` lists the exact URLs and what was taken.

## Optional companion decision

`latitude-dev/eval-skills` (MIT, nine skills, last commit 2026-04-24, read at `6a5ad37`): a workflow of annotation, issue discovery, rule or judge selection, judge creation and alignment, golden set building and regression running.
It covers error analysis from real traces, which the plugin's own references describe only briefly.
The judge-alignment skill overlaps `judge-calibration.md` and is the more step-by-step of the two.
Five of the nine skills carry an offer of the vendor's hosted product or point to one that does.
Decision: an opt-in row `llm-eval-workflow` (default off) installs only the four that do not promote it (`llm-eval-type-selector`, `llm-judge-creator`, `llm-golden-dataset-builder`, `llm-regression-runner`); nothing is vendored.
The pointer text lives in `llm-evaluation-and-operations`.
Error analysis from traces and annotation guides stay gaps because the skills that cover them are not installed.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
|---|---|---|---|---|
| Single call vs workflow vs agent | `llm-application-design`, `agents.md` | shipped | `llm-application-design-fires` | not yet |
| Model and provider choice from evidence | `model-choice.md` | shipped | `model-migration-constraint-fires` | not yet |
| Prompt and context design | `llm-application-design` SKILL body | shipped | `llm-application-design-fires` | not yet |
| Structured outputs and failure paths | `structured-outputs-and-tools.md` | shipped | none | not yet |
| Tool permissions and approval | `structured-outputs-and-tools.md` | shipped | `agent-trifecta-red-herring-fires` | not yet |
| Tool interface design | `tool-interface-design.md` | shipped | none | not yet |
| Prompt injection defence by architecture | `prompt-injection-defence.md` | shipped | `agent-trifecta-red-herring-fires` | not yet |
| Realtime voice and streaming budgets | `realtime-voice.md` | shipped | none | not yet |
| Chunking, indexing, tenant isolation | `chunking-and-indexing.md` | shipped | `retrieval-and-grounding-fires` | not yet |
| Hybrid, rerank and graph retrieval | `hybrid-and-graph-retrieval.md` | shipped | `retrieval-diagnosis-red-herring-fires` | not yet |
| Retrieval quality diagnosis | `diagnosing-retrieval-quality.md` | shipped | `retrieval-diagnosis-red-herring-fires` | not yet |
| Grounding, citations and refusal | `grounding-and-citations.md` | shipped | none | not yet |
| Golden sets and rubrics | `evaluation.md` | shipped | `llm-evaluation-and-operations-fires` | not yet |
| Judge calibration and bias tests | `judge-calibration.md` | shipped | `judge-without-labels-fires` | not yet |
| Agent and trajectory evaluation | `agent-evaluation.md` | shipped | none | not yet |
| Regression gates and noise | `evaluation.md` | shipped | `llm-evaluation-and-operations-fires` | not yet |
| Model migration and deprecation | `model-migration.md` | shipped | `model-migration-constraint-fires` | not yet |
| Monitoring, traces and privacy in logs | `monitoring-and-guardrails.md` | shipped | none | not yet |
| Guardrails and incident handling | `monitoring-and-guardrails.md` | shipped | none | not yet |
| Cost and latency engineering | `cost-and-latency.md` | shipped | none | not yet |
| Step-by-step eval type choice, judge writing, golden set building and regression runs | `llm-eval-workflow` upstream row through `llm-evaluation-and-operations` | optional upstream | none | not yet |
| Error analysis from production traces | brief mention in `evaluation.md` | gap (upstream skill left out for vendor promotion) | none | not yet |
| Annotation guides and labelling operations | partly in `judge-calibration.md` | gap (upstream skill left out for vendor promotion) | none | not yet |
| Predictive ML on tabular data | not here | out of scope (`pro-ml`) | `pro-ai-embedding-wording-stays-quiet` | not yet |
| Full security threat model | not here | out of scope (`pro-security`) | `agent-trifecta-red-herring-fires` (hand-off) | not yet |
| Fine-tuning, distillation and training data | none | gap | none | not yet |
| Multimodal and document-understanding pipelines (OCR, layout, vision) | none | gap | none | not yet |
| Prompt management, versioning and release workflow | thin mention in `evaluation.md` | gap | none | not yet |
| Memory and long-running agent state beyond a single session | `agents.md`, short | gap | none | not yet |
| MCP server design and tool catalogue management | none | gap | none | not yet |
| Provider-specific caching and batch recipes | pointers to docs only | gap | none | not yet |
| Safety policy and content moderation design | `monitoring-and-guardrails.md`, short | gap | none | not yet |
| Compliance conclusions (privacy, AI regulation) | not here | out of scope (`software-counsel`) | `model-migration-constraint-fires` (hand-off) | not yet |

Counts: 20 shipped, 1 optional upstream, 2 out of scope with an owner, 1 out of scope for legal conclusions, 9 gaps.

## Ranked gap list

1. Prompt management and release workflow.
   Closing it takes a reference under `llm-evaluation-and-operations` on prompt versioning, review, flags and rollback, written against at least two real prompt-store designs.
2. Fine-tuning and training data decisions.
   A reference on when fine-tuning beats prompting and retrieval, with the data and eval cost.
   It needs sources on provider fine-tuning terms that change often, so it should be written with dated links.
3. Multimodal and document pipelines.
   A reference under `retrieval-and-grounding` on parsing scanned documents, tables and layout and how to evaluate extraction.
   The ingestion half is touched in the retrieval diagnosis file.
4. Memory and long-running agent state.
   Extend `agents.md` with a procedure for memory provenance, expiry and poisoning tests.
5. MCP and tool catalogue design.
   A reference on exposing tools through a protocol server, including trust of third-party servers.
6. Safety policy design beyond guardrails.
   Needs a product owner input, so write a question set before a reference.
7. Provider caching and batch recipes.
   Keep as pointers to current vendor documentation; a reference that copies behaviours will date quickly.

No live eval has been run, so "demonstrated" is "not yet" on every row.
Routing and static checks do not count as demonstration.
