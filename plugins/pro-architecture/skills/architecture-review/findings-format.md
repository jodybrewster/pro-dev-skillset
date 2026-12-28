# Findings format

Every architecture review returns this exact shape, in this order.

## 1. Summary line

```text
blockers: <n>  majors: <n>  minors: <n>  unknowns: <n>  not reviewed: <n>
```

Two spaces between pairs.
When blockers, majors and minors are all zero, the next line is "No architecture findings in the reviewed scope."
That sentence is not an approval and the report never says "approved" or "LGTM".

## 2. Target and scope

One short paragraph: what was reviewed (proposal path, repository path or diff range), what scope was requested and the lenses applied.

## 3. Findings table

One row per finding, ranked Blocker first.

| id | severity | lens | evidence | impact | remediation | verify |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | Blocker | Failure and recovery | `src/payments/charge.ts:41-58` | A timeout after the provider accepts triggers a retry that charges twice | One key per intent, persist before the first attempt, query by key after a timeout | Test: fake provider accepts then times out, expect one charge |

Rules for each cell:

- evidence: `path:line` or `path:start-end` or a document section heading.
  Cite only lines that were opened.
- impact: the failure scenario in one sentence, naming the input or state that triggers it.
- remediation: the change that removes the cause, not a symptom patch.
- verify: a test, check or observation that fails before the fix and passes after.
- When a cell needs more than two sentences, keep the row short and add a numbered note under the table with the same id.

## 4. Unknowns

Things that could not be established from the target.
These are not defects.

| id | question | why it matters | who can answer | how to find out |
| --- | --- | --- | --- | --- |
| U1 | Does the provider honour idempotency keys, and for how long? | Decides whether A1 can be closed on the provider side | Payments owner | Provider documentation or a staging test |

Never move an unknown into the findings table to look decisive.
Never invent an answer.

## 5. What was not reviewed

A list of the parts of the target skipped and the reason: out of scope, not provided, too large, unreadable or left to another reviewer.
Always include these two lines when they hold:

- Security: left to security-architect.
- Line-level code quality and tests: left to requesting-code-review.

## 6. Closing line

```text
model: <model id>  host: <claude or codex>
```

Write `none` for the model when it cannot be determined.

## What the report never contains

- An approval, a sign-off or a merge recommendation.
- A finding with no evidence or no scenario.
- A fix applied to a file.
- Praise padding.
  One specific strength may be named when it is true.
- Invented numbers, SLAs, prices or compliance conclusions.
