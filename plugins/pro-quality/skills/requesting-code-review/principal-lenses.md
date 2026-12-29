# Principal lenses

The code-reviewer reads this file on demand, after it has read the diff and before it ranks findings.
Skip it for a diff that changes only docs, comments, formatting or tests.
The lenses add depth to the five lenses in the agent.
They add no sixth lens and no new severity: a finding goes under the lens named in the Report under column and is ranked by the Severity rules in the agent.

| Lens | Report under | Look for |
|---|---|---|
| Invariants | Correctness | A rule that must always hold and a path in the diff that breaks it |
| Tenant and ownership isolation | Correctness | A read, write, cache entry or job that is not scoped to its owner |
| Transactions and partial failure | Correctness | State left half-written when a second step fails |
| Retries and idempotency | Correctness | A repeat that does the work twice |
| Resource lifetime | Correctness | A handle, connection, timer or task that outlives its owner |
| Cache boundaries | Correctness | A key that is too coarse or an entry that never goes stale |
| Backward compatibility | Correctness | Old and new code, data or callers meeting during a rollout |
| Test adequacy | Tests | A test that passes without exercising the change |
| Operations | Design | A change that cannot be rolled out, rolled back or seen |

## Invariants

- What must always be true here: a balance never negative, one active row per key, a status that only moves forward?
  Name it from the brief, the schema or the code that depends on it, never from a guess.
- Which path in the diff writes the state without the check the other paths run?

Evidence: the line that states or relies on the invariant and the changed line that can break it.

## Tenant and ownership isolation

- Does every query, cache key, file path, queue message and background job in the diff carry the tenant or owner it belongs to and does every read filter by it?
- Can one tenant's input reach another tenant's row, entry or job through an id, a key or shared module state?

Report a wrong-tenant result as a correctness break and name the data that crosses.
Add the pointer line for pro-security when the same path is also exploitable; leave the attack to it.
Evidence: the line that builds the key or the query and the line of the caller that supplies the tenant.

## Transactions and partial failure

- List every write the operation makes.
  Which of them run after the commit point or outside the transaction?
- If the second write, the third item or the external call throws, what is left behind: a committed row, a held reservation, a sent message?
  What does the caller do next?

Evidence: the commit line and the later write that can fail, plus the caller's retry or error handling.

## Retries and idempotency

- What runs again on a retry, a redelivered message, a double click or a requeue: the whole operation, the failed step only or the batch?
- Does the repeated step carry an idempotency key, a unique constraint or a guard that makes the second run a no-op?
  Is the retry bounded and limited to errors that can succeed later?

Evidence: the line that repeats and the line that proves the effect is not repeatable, or its absence.

## Resource lifetime

- Does every connection, handle, listener, timer or spawned task the diff opens get closed on the error path and on cancellation?
- When the caller cancels or times out, does the work stop or does it keep running after the caller has gone?

Evidence: the line that opens and the exit path with no matching close.

## Cache boundaries

- Does the key contain every input that changes the value: tenant, user, locale, role, version?
- What changes the source value? What removes or expires the entry?
  Is a stale or failed read cached?

A staleness window that the brief sets is not a finding unless the diff breaks that bound.
Evidence: the key line and the line that writes the source value.

## Backward compatibility

- Can code that is still running during a rolling deploy read what the new code writes? Can new code read what the old code wrote?
- Does the diff change a public signature, response shape, event, column or persisted format that a caller outside the diff relies on?

Evidence: the changed contract line and one caller, consumer or stored value that still uses the old shape.

## Test adequacy

- Would each new test fail if the behavior in the diff were removed or broken?
  A test that only asserts that a call rejects, that uses one tenant, one item or one status, or that mocks the unit it claims to test passes without exercising the change.
- Which failure path in the diff has no test that asserts its state afterwards?

Evidence: the test line and the changed line it fails to cover.
Name the case that would fail on the current code.
Walk the scenario list in `test-scenarios.md` beside this file for each new function.

## Operations

- Can this ship and roll back safely: migration order against code order, a flag, a default that is safe when the flag is unset?
- Will someone see it fail: a log, metric or error on the new path with no secret or personal data in the output?

Evidence: the migration, flag or log line and what an operator sees when it goes wrong.
Leave database design to database-reviewer and service boundaries to architecture-reviewer when those specialists ran beside you.
Add one pointer line instead of a finding.

## Shape of a finding

Each finding carries:

- `path:line` of the changed code and, when a second place proves it, that `path:line` too;
- impact: who or what is affected and how;
- confidence: `high` when you read the whole path from the changed line to its effect, `medium` when one caller or config is outside what you could read;
- recommended change: the smallest change that fixes it, concrete enough to apply;
- verification: the test case or command the author runs to see it fail before the change and pass after.

Below medium, say what you could not confirm in the unsure line.
Never report it as a finding.
A line you did not open is not evidence.

## When lenses disagree

A fix for one lens can cost another: parallel calls for speed against ordering and retries for safety.
Report it once, under the most severe lens.
Settle it in this order: data integrity and isolation, then compatibility, then the brief's stated targets, then performance, then design.
When the brief sets a target such as a time limit, a recommendation that gives up the target is wrong too.
Recommend the change that meets both and say which part of it answers which lens.
Do not file the performance half as a second finding.
