---
name: llm-application-design
description: Use when designing or changing a feature built on a large language model - "which model should we use", "design the prompt", "structured output", "JSON schema for the response", "function calling", "tool use", "tool permissions", "prompt injection through tool results", "agent loop", "should this be an agent", "streaming responses", "realtime voice", "speech-to-text", "text-to-speech", "barge-in". Covers model and provider choice, prompt and context design, structured outputs, tool permissions, agent bounds and voice latency. Not for retrieval over documents (retrieval-and-grounding), measuring or operating an AI feature (llm-evaluation-and-operations), predictive machine learning such as churn models (pro-ml), how coding agents build software (pro-ai-sdlc), a general security threat model (security-architect) or a question about what an LLM is.
---

# LLM application design

## Overview

This skill designs the parts of a feature that call a language model: which model and provider, what goes into the prompt, what shape the answer takes, what the model may do and how long it may run.
Every choice rests on evidence from the team's own task or on a labelled assumption.
The skill is provider-neutral.
Model names, prices, context sizes and limits change often, so check the provider's current documentation and date what you copy.

## When to use

- A feature will call a model for the first time, or its model, prompt or tools are changing.
- The person asks whether a task needs an agent, a workflow or a single call.
- A tool will let the model read private data or cause a side effect.
- The output feeds code, so its shape must be validated.
- A voice or streaming interface has a latency budget.

## When to stay quiet

A CSS change, a SQL question, a churn-prediction model and "what is an LLM" need none of this.
Answer in one line and stop.
Search over documents is `retrieval-and-grounding`.
Measuring quality, monitoring and cost control are `llm-evaluation-and-operations`.
Predictive models on tabular data belong to `pro-ml`.
A general security threat model is `security-architect`.

## Evidence collection

1. Read the repository for model calls, prompt files, schemas, tool definitions, provider SDK versions and any eval set.
2. State the task in one sentence: input, output, who sees it and what a wrong answer costs.
3. Ask at most four questions, only for what the files cannot answer: the quality bar, the latency budget, the data classes that may leave the building and who approves side effects.
4. Mark every number the person did not give as UNSET.
   Cost per request is an estimate with its assumptions written beside it.

## Procedure

1. Choose the model last, after the task is written down and a small eval set exists ([model-choice.md](model-choice.md)).
2. Decide single call, workflow or agent ([agents.md](agents.md)).
   Start with the simplest shape that meets the quality bar.
3. Design the prompt and context: what the model must know, in what order, with untrusted text fenced and labelled as data.
4. Fix the output contract: a schema, a validator, a repair step and a refusal path ([structured-outputs-and-tools.md](structured-outputs-and-tools.md)).
5. List tools with the least permission each needs.
   Side effects need a human approval step or a reversible action.
   Shape each tool so the model can use it correctly ([tool-interface-design.md](tool-interface-design.md)).
   When untrusted text meets a tool, map the trust boundaries and score the blast radius ([prompt-injection-defence.md](prompt-injection-defence.md)).
6. Set budgets: tokens, tool calls, wall time and money per request and per user.
7. For voice or streaming, split the latency budget per stage ([realtime-voice.md](realtime-voice.md)).
8. Hand the design to `llm-evaluation-and-operations` for the eval set and monitoring.

## Decision criteria

- A single call beats a workflow and a workflow beats an agent when the quality bar is met.
- Quality evidence comes from the team's own eval set, never from a vendor leaderboard.
- Least privilege per tool.
  A tool that sends, deletes, pays or writes needs an approval gate.
- Anything the model reads from a tool result, a web page or a retrieved document is untrusted input.
- Output that code will consume is validated by code, even when the provider enforces a schema.
- Every loop has a step limit, a token or time budget and an exit that does not depend on the model agreeing.

## Worked example

Fictional company Fernwick Freight wants an assistant that reads inbound carrier emails, extracts a delay notice and drafts a reply for a dispatcher.
The person gave no latency target and no quality bar, so both are UNSET.
Design: one extraction call with a JSON schema (carrier id, shipment ids, new ETA, confidence), validated in code against the shipment table.
A second call drafts the reply from the validated record only.
The email body is fenced as data and the drafting call has no tools.
Sending needs a dispatcher click.
No agent is justified yet because the steps are fixed.
Cost per email is estimated from average token counts the person measures on 50 real emails, with prices read from the provider page on the day of the estimate.
Model choice waits for an eval run of two candidates on those 50 emails.

## Difficult case

A product manager wants an agent that "handles refunds end to end".
Split the job: the model classifies and drafts, a service with its own authorisation issues refunds under a limit and a person approves above it.
The refund tool takes an order id and a reason code from an allow-list and nothing free-form.
The agent can be wrong, so the amount and the customer come from the order system and never from the model.

## Failure modes to avoid

- Choosing a model from a blog post or a leaderboard.
- An agent where a fixed pipeline would do.
- Tools with broad scope such as "run a shell command" or "fetch any URL".
- Trusting a schema-valid answer as a correct one.
- Putting user text or a document into the system prompt as if it were instructions.
- A retry loop that repeats a side effect.
- Sending personal data to a provider with no check of its terms.
- Stating prices or limits from memory.

## Verification

- Each model choice names the eval run or the UNSET gap behind it.
- Each cost figure lists its assumptions and the date of the price source.
- Every tool has a stated permission scope and an approval rule for side effects.
- Every loop has a numeric bound or says UNSET and who must set it.
- Every output consumed by code has a validator and a failure path.
- Data classes sent to the provider are listed against the provider's terms.

## Output

A design note with: the task and its UNSET list, the chosen shape (call, workflow or agent) with the rejected options, the prompt and context layout, the output contract, the tool table (tool, scope, side effect, approval), budgets, the voice latency budget when relevant and the eval hand-off.
Record costly decisions as an ADR (`/pro-ai-sdlc:adr` or `/pro-ai-sdlc-egm:adr` when one of those is installed; otherwise a decision section in the output).
Dispatch the read-only `ai-reviewer` agent on the finished design for a fresh-context challenge.
