# Specialists

A specialist plugin is a plugin that is opt-in by design and declares the `specialist` keyword in its `.claude-plugin/plugin.json` ([ADR-0031](./decisions/0031-specialist-plugins.md)); the loop chooses them as [ADR-0032](./decisions/0032-specialist-selection.md) records.
Architecture, a cloud or a database are examples: a project installs one when the work calls for it.
The `pro-ai-sdlc-egm` loop can use an installed specialist at design time and at review time.
It never depends on one.
With none installed, every stage behaves as it does without this page.

## specialist.json

A specialist plugin ships `specialist.json` at its root.
It tells the loop when the plugin is relevant and which agent to dispatch.

- `schemaVersion`: 1.
- `domain` and `label`: the short id and the name shown to the person and used as the Source of a finding.
- `covers`: one sentence on what the specialist looks at.
- `triggers.paths`: path globs matched against the design file and the changed files.
- `triggers.keywords`: phrases matched against the design text, the intent summary and the diff.
- `design.agent` and `review.agent`: the agent in the same plugin that runs at each stage.

`plugins/pro-architecture/specialist.json` is the worked example.
Its `triggers.paths` include `docs/designs/**`, `docs/adr/**`, `**/*.proto` and `**/openapi*.{yaml,yml,json}`.
Its `triggers.keywords` include "service boundary", "idempotency", "outbox", "breaking change" and "failover".
Both `design.agent` and `review.agent` are `architecture-reviewer`.

## The discovery block

A `specialist.json` may also carry a `discovery` block: `intents`, `negatives`, `strong`, `weak` and `stack`.
It is optional and `schemaVersion` stays 1, so older readers ignore it.
Two things read it.
The `capability-nudge.py` hook in pro-core uses it to suggest a specialist that is not installed ([capability-discovery.md](./capability-discovery.md), [ADR-0034](./decisions/0034-capability-discovery.md)).
`scripts/specialists.py` uses it as one more way a specialist becomes relevant: a design or diff that scores 0.6 or more against the block with two independent signals in one paragraph selects the specialist even when no path glob and fewer than two keywords match.
The two signals are two distinct strong phrases, or one strong phrase and a similarity to an intent that holds without the phrase's own words; a negative that dominates the paragraph cancels it and one strong word alone selects nothing.
The path and keyword rule still decides alone for a specialist without the block.
It also decides alone when `capability_match.py` is missing next to the script.
A specialist may omit `design` and `review`; it is then found by discovery and never dispatched by the loop.
A plugin that is not a specialist ships the same block as `discovery.json` at its root.

## How selection works

`scripts/specialists.py select` runs at two points.
At design review it runs with `--stage design` against the design file and a one-line summary of the intent.
At review it runs with `--stage review` against the diff from the review's base.
A specialist is relevant when one path glob matches or two distinct keywords match or its discovery block scores 0.6 or more with two independent signals in one paragraph.
At most three are selected.
Zero is normal: an ordinary change with nothing relevant runs no specialist.

Selected specialists run as read-only subagents with fresh context, in the same turn as the existing reviewer.
They get only the design path, the intent path and the scope at design time, or the diff spec and the scope at review time.
They get no claim from the author (ADR-0012).

At design time the findings are merged with the reviewer's, mapped to Blocker, Major and Minor and added to the design's `## Flagged concerns` table with the specialist's label as Source.
This happens before the design is committed and before the review is recorded, because an edit after that voids the review.
At review time the findings go in a separate advisory section and do not change the reviewer's counts unless the session records one through `lessons.py raise` with its source named.

## Missing expertise

`select` also lists specialists whose triggers matched but whose plugin is not installed.
Both stages print one line naming who was chosen and why and which relevant expertise is missing.
A missing specialist is visible and never blocks a design, a review or a pull request.

## Adding a specialist

Add `specialist.json` to the plugin and the `specialist` keyword to its manifest.
Nothing in the loop changes: the next `select` finds it.

## Design drift

`/pro-ai-sdlc-egm:execute` runs a scoped drift step (stage 7b) between proving the work done and opening the pull request.
`design-drift.py scope` lists what the change touched and the `design-drift-check` skill compares it with the approved design.
It writes `intent/<folder>/drift.md` and puts a three-line summary under "Potential concerns" in the pull request.
The step is advisory.
It never edits the design or the approval record and never blocks.
Operational documentation is already covered by the pre-PR checks in pr-check (required-docs and doc freshness), so the step does not repeat them.

## Periodic full audit

Run `/pro-egm:drift docs/designs` by hand, for example monthly or before a release.
It compares every design document with the code and writes a dated report.
The marketplace installs no scheduled job.
When pro-egm is absent the full audit is unavailable and the scoped step still runs.
