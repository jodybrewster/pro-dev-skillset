# ADR-0032: The design loop chooses installed specialists by relevance and never depends on one

Status: proposed
Date: 2026-12-28
Decided by: the maintainer

## Context

ADR-0031 defines specialist plugins and leaves open how a methodology uses them.
`pro-ai-sdlc-egm` is the preferred daily loop.
It has to work in a repo with no specialist installed, keep its approval semantics and its host contract with Mieruka while review stays independent.
At the same time, a design that touches message delivery or a diff that changes a partition key deserves the expert who knows that area when that expert is installed.
Running every installed specialist on every change would turn an ordinary change into a review committee and spend Opus calls for nothing.

## Decision

Each specialist plugin ships a `specialist.json` at its root: a schema version, a domain, a label, a one-line scope, triggers (path globs and keywords) and the agent it offers at the design stage and at the review stage.
It is a manifest the plugin owns, not a registry; nothing outside the plugin lists specialists.

`pro-ai-sdlc-egm/scripts/specialists.py` selects:

- Candidates are plugins from this marketplace that are installed and enabled for the repo and ship a valid `specialist.json`.
- A candidate is relevant when one path glob matches the design file, a file it names or a changed file, when two distinct keywords appear in the design text or the added lines of the diff, or at review when one of its content rules trips: a rule names path globs and regular expressions for the lines the change added, optionally limited to a named enclosing block such as an async def.
- A candidate that carries a `discovery` block (ADR-0034) is also relevant when the block scores 0.6 or more with two independent signals in one paragraph: two distinct strong phrases, or one strong phrase and a similarity to an intent that holds without the phrase's own words.
  A negative that dominates the paragraph cancels it.
  One strong word alone is never enough, so discovery keeps the two-signal rule that two keywords keep.
- At most three are selected, highest score first; the rest are listed as deferred.
- Relevant specialists that are not installed are named from the marketplace catalog when it can be read; they never block anything.
- The script always exits 0 and prints one summary line the loop shows to the person.

The loop uses the result as advice:

- At design, selected specialists run read-only beside the existing reviewer and their findings are review findings; only a policy, security or personal-data finding left open becomes a flagged concern, exactly as for the reviewer.
- At review, their findings appear in an advisory section after the reviewer's report and never change its counts.
- After the build, a scoped design-drift step compares the linked design and touched contracts with the diff and writes `intent/<folder>/drift.md`; it never edits the design or its approvals.
  The directory-wide `/pro-egm:drift` stays a periodic audit run by hand.

No step was added to `sdlc-methodology.json`, so the host contract is unchanged.

## Consequences

A new specialist joins the loop by shipping `specialist.json`; the loop needs no edit.
Triggers are a lexical guess at relevance, so a plugin's keywords must be specific enough that a CSS or copy change selects nothing; a reviewer of a specialist plugin checks them.
Selection depends on reading the install records (`claude plugin list`, then `installed_plugins.json`), so a host that hides them sees no specialists and the loop runs as before.
Reverse it if specialists produce mostly noise at design time, or if a host needs to drive selection itself, in which case the manifest becomes part of the host contract.

## Enforced by

- [`tests/unit/specialists.test.mjs`](../../tests/unit/specialists.test.mjs): zero, one and several installed specialists, irrelevant changes, the cap, disabled plugins, malformed manifests and the catalog.
- [`tests/unit/design-drift.test.mjs`](../../tests/unit/design-drift.test.mjs): matching and mismatching designs, stale READMEs, absent pro-egm and approval preservation.
