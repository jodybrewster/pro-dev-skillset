# Finding record

One shape for every finding from `security-architect` (challenge and diff) and `security-audit`.
A finding that lacks a field is not a finding.
It goes to "open questions" or "worth a second look" with the one fact that would settle it.

## Fields

| Field | What it holds |
|---|---|
| Asset | What is at risk, named: the customer export files, the notes of every tenant, the support host. Not "data". |
| Risk | Who does what to the asset and what they gain, in one or two sentences. For a plan this is the abuse case. For code it can be numbered steps from attacker input to impact. |
| Evidence | `file:line` or a config path plus the quoted text. A claim that something is missing quotes the place where it would be and the sibling that has it. Unquotable means unverified. |
| Confidence | 1-10 with the reason, calibrated in [false-positives.md](./false-positives.md). |
| Mitigation | The smallest change that closes the risk and is proportionate to it: narrow a grant instead of removing the role, scope a query instead of rewriting the data layer. Name the owner when the plan or repo says who owns it. |
| Verification | A safe way to confirm the fix. See below. |

Severity (critical, high, medium or low in code review, blocking, should-fix or note in a plan challenge) stays in the heading of the item as it does today.

## Verdicts

Every candidate ends with one verdict:

- `finding`: all six fields present.
- `accepted`: a deviation that a documented, current exception covers. Quote the exception (register entry, ADR, comment with owner and date), state the constraint it gives and check that the compensating controls it lists exist. Suggest confirming the review date. Do not call it a vulnerability.
- `false-positive`: a scanner or an earlier pass raised it and tracing the code shows the risk does not exist. Say which link of the chain breaks: the value is not attacker-reachable, a closed map or allowlist selects it, a control upstream handles it.
- `unverified`: plausible but not quotable. Keep it out of the main list.

A broad grant, a public-looking setting or an unscoped query is a candidate and not yet a finding.
Look for the documented constraint and the control before choosing the verdict.

## Safe verification

Verification never touches a live target and never uses a real credential.
Prefer, in this order:

1. A test on owned data: a unit or integration test with two seeded tenants or two roles against a test database.
2. A static check on the text: a policy checker or simulator run on the policy file, a plan-only run of the infrastructure tool, a manifest lint, a grep that asserts a flag value.
3. A replay in a sandbox: a recorded input run with no network and no real credentials.
4. Reading the code path when none of the above exists, said plainly as "traced, not executed".

Do not write "try it in production", "send a request to the endpoint" or "test the leaked key".
Do not write exploit code.
A reproduction is a failing test or a failing check, not a payload.

## Output shape

In a plan challenge each item keeps its line in the section and adds the fields after it, for example:

```
- [9/10] Blocking: the export endpoint takes `account_id` from the query string.
  Asset: every tenant's export files.
  Risk: any signed-in user downloads another tenant's data by changing the id.
  Evidence: plan section 3, "the client passes account_id".
  Mitigation: derive the account from the session and drop the parameter.
  Verification: a test with two accounts that asks for the other's export and expects 403.
```

In a diff review or an audit each finding is a block with the same labels plus severity, location and exploit steps.
The literal heading `## Security challenge` and the last line `blocking: <n>  should-fix: <n>  notes: <n>` are read by other tools and stay as they are.
The tally counts findings by severity: critical and high are `blocking`, medium is `should-fix`, low is `notes`.
