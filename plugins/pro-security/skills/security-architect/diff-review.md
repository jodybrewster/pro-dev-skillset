# Diff review procedure

Use this when code exists.
The input is a diff, a branch, a commit range, a PR or staged changes.
The goal is to catch security problems before they are pushed.

## 1. Get the diff

- Push or PR: `git diff <upstream>...HEAD`, the exact command the push gate hands over.
- Staged changes: `git diff --cached`.
- Working tree: `git diff` plus untracked files from `git status`.
- Branch: `git diff $(git merge-base HEAD <base>)...HEAD`, where `<base>` is the default branch.
- Range or PR: the range or the PR's base and head as given.

The scope is the diff you were handed and nothing else.
Read the hunks and each changed file in full.
For every changed or added symbol, run `Grep` on that symbol's name to find its direct callers and read those files, at most five.
Never list or walk the tree with `Glob`.
A file the diff does not touch is out of scope unless it calls a changed symbol.
Whole-repo posture work belongs to the `security-audit` skill.

## 2. Ask the design question first

Before reading line by line, decide two things.

- Does the change match its stated intent, or does it do more than it says?
- Does it widen the attack surface: a new endpoint, a new input, a new privilege, a new dependency, a new external call, a new place secrets or personal data flow?

A change that adds surface needs the controls to arrive in the same change.
If a new endpoint lands with no authorization check, that is a finding even when every line is clean.

## 3. Run the checklist on the changed lines

Use the "Code or config signal" column of [../security-audit/checklist.md](../security-audit/checklist.md) on the changed lines and the paths that reach them.
Scope everything to the diff.
Pre-existing problems in untouched code are out of scope unless the change makes them reachable.

Two enumeration steps catch what a line-by-line read misses:

1. For every changed or added handler, query, job, cache access or grant, list its siblings in the same file and compare the scope each one applies (see [../security-audit/authz-and-tenant-isolation.md](../security-audit/authz-and-tenant-isolation.md)). One that lacks the filter or check its neighbours have is a finding candidate. Quote both.
2. For every changed IAM, RBAC, storage or agent-tool configuration, read the grant against its stated purpose and look for a documented exception before judging it (see [../security-audit/authz-and-tenant-isolation.md](../security-audit/authz-and-tenant-isolation.md), [../security-audit/assurance-controls.md](../security-audit/assurance-controls.md) and [../security-audit/agent-tool-permissions.md](../security-audit/agent-tool-permissions.md)).

## 4. Filter

Apply [../security-audit/false-positives.md](../security-audit/false-positives.md): the hard exclusions, the precedents and the pre-emit gate.

- Report findings at confidence 8 and above.
- List confidence 5 to 7 in a short "worth a second look" section, each with the one fact that would settle it.
- Drop everything below 5.
- A finding you cannot quote from the code is unverified and goes no higher than 5.
- A change a current documented exception covers is listed as accepted with its rationale, not as a finding.
- A scanner warning is a lead. Trace the data flow and drop it with a one-line reason when the risk is not there.

## 5. Write each finding

Follow [../security-audit/finding-record.md](../security-audit/finding-record.md).
For every reported finding:

- Severity: critical, high, medium or low.
- Asset: what is at risk.
- Risk: numbered steps from attacker input to impact.
- Evidence: `file:line` and the quoted lines.
- Confidence: N/10 with the reason.
- Mitigation: the smallest proportionate change that closes it.
- Verification: a safe, offline way to confirm the fix, such as a two-tenant test, a policy check or a plan-only run.

Optionally dispatch the `security-auditor` subagent for each finding to verify it independently.
Give it only the file, the line and the false-positive rules.
When subagents are not available, re-read the code with a skeptic's eye and mark the finding "self-verified".

## 6. Verdict

End with one of:

- Safe to push: nothing at 8 or above.
- Fix before push: list the findings that must change, in priority order.

The tally line `blocking: <n>  should-fix: <n>  notes: <n>` counts findings by severity: critical and high are `blocking`, medium is `should-fix`, low is `notes`.

Keep the report short.
Do not add a disclaimer block.
For a broader posture check, point to `/pro-security:security-audit`.
