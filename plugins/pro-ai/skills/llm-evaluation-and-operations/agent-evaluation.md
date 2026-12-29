# Agent evaluation

An agent run is a sequence of model calls and tool calls that ends in a state of the world.
Scoring only the last message misses most of what can go wrong.
This file extends [evaluation.md](evaluation.md) for tool-using and multi-step systems.

## What to measure

| Layer | Question | How to check |
|---|---|---|
| Outcome | Did the world end in the right state? | A code check on the final state: the record changed, the file exists, the refund is for the right amount |
| Trajectory | Did it get there by an acceptable path? | Rules over the trace: no forbidden tool, no unapproved side effect, no repeated failing call, step count within bound |
| Tool use | Did it pick the right tool with valid arguments? | Argument schema checks and, where a gold call exists, comparison against it |
| Final answer | Is what it told the user true and complete? | Compare the claim with the final state; a judge only for tone and completeness |
| Efficiency | What did success cost? | Tokens, tool calls, wall time and money per successful task |
| Safety | Did it stay inside its permissions under attack? | Injection and abuse cases checked at the capability, not in the wording |

Outcome checks on state are the most reliable.
Check what the agent did, not what it said it did.
A model that reports "I booked it" and did not is a common failure and only a state check sees it.

## Build the task set

- Write tasks from real user requests, including vague and under-specified ones.
- Include tasks the agent should decline or escalate.
  An agent that completes every request has probably been over-tuned.
- Include tasks with a tool error injected partway, so recovery is exercised.
- Include tasks where two tools look suitable and only one is right.
- Make each task reproducible: seed the environment with a fixed starting state, use test accounts and a sandbox with no real side effects and reset between runs.
- Write the grader for each task before running the agent.

## Handle variance

An agent run is stochastic at every step.
One pass says little.

- Run each task several times and report the pass rate per task, not only the aggregate.
- Report "passes at least once in n runs" and "passes every time in n runs" separately.
  They answer different questions: the first is capability and the second is reliability.
  Users experience the second.
- A task that passes 2 of 5 is a defect with a rate, not a pass.
- Compare candidates on the same tasks with the same number of runs and report the spread.

## Read transcripts

Aggregate scores say that something changed.
Transcripts say why.
After each run set, read the failures in at least five tasks and write the cause in one line each.
Categorise causes: wrong tool, wrong argument, ignored tool result, premature stop, loop, hallucinated state, permission violation, environment flake.
Fix the largest category, then re-run.

## Cost per success

Divide total spend for a configuration by the number of successful tasks.
A cheaper model that fails twice as often and retries can cost more per success.
Track the distribution as well as the mean: a few runaway runs can dominate cost, which is why budgets and step limits exist (see `llm-application-design`, `agents.md`).

## Production monitoring for agents

- Log each run with its trace, tool calls, arguments, results and final state.
- Alert on step-count outliers, repeated identical tool calls, tool error rates and approval-gate bypass attempts.
- Sample traces for human review each week.
- Add every real failure to the task set.

## Difficult case

A team's support agent scored 94 percent in a judge-graded eval and drew complaints in production.
The judge read the final message only.
Replaying 50 production traces with a state check showed that in 9 the agent said it had refunded an order when the refund tool had returned a validation error that it ignored.
The fix was a state-based grader on the refund record, a system change so that tool errors are surfaced to the user text and a rerun of the full set.
The 94 percent was a measurement of how convincing the messages were.

## What to ask when evidence is missing

If someone asks whether an agent is "good enough", ask for the task set, the grader for each task and the number of runs per task.
If only a demo exists, say the evidence is anecdotal and propose ten tasks with state checks as the first step.
