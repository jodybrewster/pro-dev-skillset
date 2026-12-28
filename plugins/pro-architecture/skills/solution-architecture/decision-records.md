# Decision records

A decision record keeps the reason for a choice alive after the people who made it have moved on.
Write one for a decision that is expensive to reverse or that a new team member would otherwise ask about.
Do not write one for a choice a linter or a framework default already settles.

## What earns a record

- A one-way door: data store, messaging backbone, tenancy model, identity provider, public API shape, region and residency, build-or-buy.
- A decision that overrides a standard or an earlier record.
- A decision made under pressure with a known cost that the team intends to repay.
- A decision where two reasonable engineers disagreed.

## Contents

Use the repository's ADR template through `/pro-ai-sdlc:adr` when it exists.
Whatever the template, the record needs these parts.

- Context: the forces at play, the constraints given and which of them are hard.
- Decision: one sentence in the active voice ("We will ...").
- Options considered, with the reason each was rejected.
  The retain-as-is option is always one.
- Consequences: what becomes easier, what becomes harder and what the team now owes (a migration, a monitor, a drill).
- Reversal condition: the observable fact that would reopen the decision, such as "when peak load passes a stated value" or "when a second team needs independent deploys".
- Status and date: proposed, accepted, superseded by a named record or deprecated.

## Practice

- One decision per record.
  A record that holds three decisions cannot be superseded cleanly.
- Records are append-only.
  A changed decision gets a new record that supersedes the old one and the old one links forward.
  The status field and that forward link are the only edits allowed to an accepted record.
- The status lives in the record and in the index.
  An index that disagrees with a record is a defect.
- Write the record in the same change as the decision when possible.
  A record written six months later describes what people remember and not what they weighed.
- Keep the prose factual.
  The strongest evidence in a record is a measurement, a constraint document or a failed experiment, each cited by path.
- A record never claims a compliance conclusion.
  It cites the requirement as given and names the owner who interpreted it.

## Failure modes

- A record that justifies a decision already made, with a straw-man option list.
  Check that each rejected option has a real reason.
- A consequences section with only benefits.
- No reversal condition so nothing ever reopens the decision.
- Records written for every library choice, which buries the few that matter.
- Status left at "proposed" for a decision the team already built.

## Checking an existing set

When asked to review a decision log, list per record: status, whether the code still matches it (cite a path), whether a later record supersedes it without saying so and whether its reversal condition has already occurred.
Report mismatches as findings with evidence.
Do not rewrite old records; add a superseding one.
The only edits to the old record are its status field and the forward link.
