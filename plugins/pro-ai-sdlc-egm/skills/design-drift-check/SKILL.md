---
name: design-drift-check
description: Use after /pro-ai-sdlc-egm:execute has built a change and before the final review, or when asked whether this branch or diff still matches its approved design. Compares the linked design and the contracts this change touched with the code it changed and sorts each divergence as implementation defect, stale documentation, intentional unrecorded decision or ambiguity, citing both sides. Advisory, scoped to one change and never edits the design. Not for code review, security review or auditing every document in the repository.
---

# design-drift-check

A design is approved before the code exists and the code then meets reality.
This skill compares the two for one change, names each gap and says which side is probably wrong.
It never decides on its own that the newer side wins.

## Steps

1. Run `python3 "${CLAUDE_PLUGIN_ROOT}/scripts/design-drift.py" scope --repo . --intent intent/<folder>`.
   Under Codex run `python3 <plugin root>/scripts/design-drift.py scope --repo . --intent intent/<folder>`, where the plugin root is the parent of the `skills/` folder that holds this skill.
   It prints JSON and writes nothing.
   Exit 2 with a one-line message means a bad argument: fix it and run again.
2. Read the design sections that relate to `changedFiles` and `contractsTouched`.
   Start with `designMentions`, then search the design for the contract names and the behaviours the diff changes.
3. Read the diff for those files with `git diff <base>...HEAD -- <files>`.
4. For each divergence write one row: what the design says (section and quote), what the code does (file:line and quote), the classification with the rule used and the next step.
5. Add the findings from the scope output that need no reading of the design: every contract touched but not named in the design.
   Read each README in `readmesNotUpdated` against the change and list it only when it now describes old behaviour; a README the change leaves true is not a finding.
6. Write the report to the `output` path from the scope output, using [drift-report.md](./drift-report.md). Return the three-line summary.

## What the scope output tells you

- `designMentions` are changed files the design names. Read the design around each one first.
- `contractsTouched` lists API specs, schemas, migrations, infrastructure and public config the diff changed. The design should say why each moved.
- `readmesNotUpdated` lists the nearest README for each changed file that the diff left alone.
- `designApproved` says whether the design is approved at its current version. Report it and never change it.
- `base` is the merge base with the default branch unless `--base` was given.

## Classifications

- Implementation defect: the design states a requirement and the code breaks it with no evidence the choice was deliberate.
- Stale documentation: the code is right by the evidence (a later ADR, a test, the intent) and the design or a README describes old behaviour. A README from `readmesNotUpdated` goes here only after reading it shows it describes old behaviour.
- Intentional unrecorded decision: the diff or its commit message shows a deliberate choice that the design never records.
- Ambiguity: the design is silent or can be read two ways, or the evidence points both ways. Ask the owner.

When the evidence for two classes is equal, choose ambiguity and say what would settle it.

## Next steps to suggest

- Implementation defect: fix the code.
- Stale documentation or a changed decision the design should carry: propose an update through `/pro-ai-sdlc-egm:design`, which reviews and approves the new version again.
- Intentional decision: record it with `/pro-ai-sdlc:adr`.
- Ambiguity: ask the owner and name the question.

## Rules

- Never edit the design file or `design-record.json`. An edit voids every approval bound to the design.
- Never mark the code correct because it is newer or because it passes its tests.
- A contract touched with no design mention is a finding even when the code looks fine.
- With no design linked, compare only contracts and READMEs and say so in the report.
- The report is advisory and never blocks the change or the pull request.
- When `fullAudit.status` is `unavailable`, write "full drift audit unavailable: pro-egm not installed".
  When it is `available`, mention `/pro-egm:drift <design directory>` for the periodic full audit and do not run it per change.

## Summary for the pull request

Return three lines for the "Potential concerns" section of the pull request body.
Line one gives the result (no drift, or the count by class).
Line two names the most serious divergence with its file.
Line three gives the next step and the path of the report.

## Cases

Normal: the design says the charge lives in `src/payments/charge.ts` and the diff changes that file in line with it.
The report reads "No drift found" and lists what was compared: the design sections read, the files and the contracts checked.

Difficult: the design says capture is synchronous with an idempotency key.
The code queues the capture and sends no key.
The missing key is an implementation defect: the design requires it and nothing argues otherwise.
Synchronous against asynchronous depends on evidence.
A commit message or ADR that explains the queue makes it an intentional unrecorded decision.
No such evidence makes it an ambiguity.
Either way the design is not edited; the report cites the design quote and the file:line.

Stay quiet: a CSS colour change with no design linked.
Run the scope script, find no contract and no README behind it and answer in one line that nothing needed comparing.
