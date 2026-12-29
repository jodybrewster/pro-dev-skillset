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
- `triggers.keywords`: phrases matched against the design text, the intent summary and the lines the change added.
- `design.agent` and `review.agent`: the agent in the same plugin that runs at each stage.
- `review.content` (optional): rules that match the content of the lines a change added, described below.

`plugins/pro-architecture/specialist.json` is the worked example.
Its `triggers.paths` include `docs/architecture/**`, `docs/adr/**`, `docs/decisions/**`, `**/*.proto` and `**/openapi*.{yaml,yml,json}`.
Its `triggers.keywords` include "service boundary", "idempotency", "outbox", "breaking change" and "failover".
Both `design.agent` and `review.agent` are `architecture-reviewer`.

## Content rules

A path or a keyword cannot see a blocking call inside an async function or a `:latest` image tag in a compose file.
`review.content` is a list of at most 20 rules for that.
A rule has an `id`, `paths` (globs for the files it looks at), `added` (regular expressions) and an optional `reason`.
It trips when a line the change added to a matching file matches one of the `added` expressions.
An optional `enclosing` object gives an `opener` and a `match` expression.
The rule then trips only inside the block it names.
The script walks up from the added line through lines with less indentation.
A line that is not an opener (an `if`, `for`, `with` or `try`) lowers the level and the walk goes on.
The first line that matches `opener` must also match `match`.
A call under a module-level `if __name__ == "__main__":` after an `async def` is outside it, because no opener is left to find.
That is how `pro-python` limits `requests.post(` and `time.sleep(` to the inside of an `async def`: the script reads the file at the head commit, so the `async def` line need not be part of the diff.
One rule that trips makes the specialist relevant on its own and adds 3 to its score.
A rule only looks at added lines, so deleting a pattern never selects anything.
A file with no matching pattern selects nothing: a plain `.cs`, `.py` or `.yaml` file does not dispatch a reviewer by its extension and a plain `.tf` file does not dispatch `pro-azure`.
The shipped rules are `sync-over-async` in `pro-dotnet`, `blocking-call-in-async-def` in `pro-python`, `compose-latest-tag` and `compose-privileged` in `pro-platform` and `terraform-azurerm` in `pro-azure`.
`pro-platform` also keeps its older path triggers, so any Terraform or Dockerfile change selects it.
Content rules run only at review.
A malformed rule makes the plugin invalid and `list` reports it.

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
At review it runs with `--stage review` against exactly the change the review reads.
A specialist is relevant when one path glob matches, two distinct keywords match, one content rule trips or its discovery block scores 0.6 or more with two independent signals in one paragraph.
At most three are selected.
Zero is normal: an ordinary change with nothing relevant runs no specialist.

### The evidence at review

The range is the merge base of `--base` and `--head` up to `--head`, the same as `base...head`.
`--head` defaults to `HEAD`.
The review command always passes it, so another branch or a PR head that is already in the local repository is read from any checkout.
The review command does not fetch.
A PR or fork head that has not been fetched (no local commit for that sha) comes back as unavailable evidence, never as an empty diff.
What the target gained after the branch point never counts.
With `--since <sha>` the range is `<sha>..<head>` and `<sha>` must be an ancestor of the head.
With `--uncommitted` the staged and unstaged changes against `HEAD` and the untracked files are added, but only when the head is the checked-out commit.
The result says `skipped` in `evidence.uncommitted` when it is not.
Grading of the open-findings ledger is a separate step and always covers every `open` or `not fixed` row.
Keywords and discovery read the added lines only.

A missing ref, a `--since` that is not an ancestor, a directory that is not a git repository, a failed or timed-out git command and a design file that cannot be read are unavailable evidence.
The result then has `evidence.status: "unavailable"` with a reason, selects nothing and says so in its `summary`.
That is never reported as "none relevant".
The person sees that the expertise check could not run and the review itself goes on.
The result of a readable range has `evidence.status: "ok"` with the range, the number of changed files and how uncommitted work was treated.

### Whose install counts

A user-scope install counts in every project.
A project or local install counts only when the real path of its `projectPath` is the directory the session was launched in, the git top level of the repository being worked on or, for a linked worktree, the main checkout of the same repository.
A monorepo subfolder is therefore its own project when Claude Code was launched there: its project settings are read and a sibling subfolder is not covered.
A nested repository with its own `.git` is its own project: a parent's install does not count inside it and its own install does not count in the parent or in a sibling.
An explicit `enabledPlugins` false in the user, project or local settings wins over any install.
A settings file that cannot be read makes every plugin count as possibly disabled.
Only plugins from the pro-dev-skillset marketplace count.
The catalog never comes from the repository under review.

Selected specialists run as read-only subagents with fresh context, in the same turn as the existing reviewer.
They get only the design path, the intent path and the scope at design time, or the diff spec and the scope at review time.
They get no claim from the author (ADR-0012).

At design time the findings are merged with the reviewer's, mapped to Blocker, Major and Minor and shown in one list with the specialist's label as a source.
The person chooses which to act on.
Only a finding about policy, security or personal data that is left open becomes a row in the design's `## Flagged concerns` table.
A specialist never adds a row on its own, so it informs a design and never blocks it.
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
