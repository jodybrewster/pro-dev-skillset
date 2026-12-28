# Agent design

## Single call, workflow or agent

| Shape | Use when | Cost of choosing it wrongly |
|---|---|---|
| Single call | One input, one output, no external data | Low |
| Workflow (fixed steps in code) | The steps are known and only the content varies | Medium: code to maintain |
| Agent (model chooses steps) | The path depends on what is found along the way | High: variable cost, latency and risk |

Start at the top of the table.
Move down only when an eval on real examples shows the simpler shape misses the quality bar.
Write that finding down.
A fixed chain of three calls is a workflow, not an agent. It is easier to test and to bound.

## When an agent earns its place

- The number of steps is not known in advance.
- Tools return information that changes the next step.
- A wrong step can be detected and undone or retried safely.
- The value of the task justifies variable cost.

## Bounds

Every loop gets all of these, set in code:

- a maximum number of model turns
- a maximum number of tool calls with a lower limit per tool for expensive ones
- a token budget and a wall-clock budget for the whole run
- a money budget per run and per user per day
- a rule for repeated identical calls, so a stuck loop stops early
- a stop path that does not depend on the model deciding to stop

When a bound is hit, return what is known, say the run was cut short and hand the rest to a person.
Do not retry the whole run silently.
Where numbers are UNSET, say who must set them before launch.

## State and memory

- Keep run state in your own store, with a run id, so a crash can resume or be audited.
- Store tool results with the call that produced them.
- Long-term memory is a data store like any other: decide what is written, who can read it, how a user deletes it and how stale entries expire.
- Memory written from untrusted content can carry an injection into later runs.
  Treat memory writes as untrusted input on the way back in.

## Handoffs between agents

- Pass a typed, validated message, not a transcript.
- Give each agent its own tool list and identity.
  A sub-agent does not inherit the parent's permissions by default.
- One agent owns the final answer and the audit trail.
- Add an agent only when a separate prompt, tool set or permission boundary is needed.
  More agents mean more places for errors and cost to compound.

## Human in the loop

- Ask for approval before side effects, with the exact action shown, not a summary the model wrote.
- Make approval cheap to give and cheap to refuse.
- Record who approved what and when.
- Define what happens when nobody answers: the run waits, expires or cancels, never proceeds.

## Failure and cost behaviour

- Timeouts on each tool call.
- Idempotency keys on side-effect calls, so a retry cannot act twice.
- A kill switch per feature that the on-call person can use without a deploy.
- Per-run traces with PII redaction, owned by `llm-evaluation-and-operations`.

## Difficult case

An "autonomous researcher" agent searches, reads pages and writes a report.
It usually finishes in six turns and sometimes loops for hundreds on a paywalled site.
Fix: cap turns and tool calls, stop after two identical fetches, set a wall-clock budget and return a partial report with the list of sources not read.
Add the stuck-run rate to the dashboard and review a sample of capped runs weekly.
