---
name: qa-suite
description: Entry point for the broad QA-skills testing suite — use when the user wants to run the whole test suite and triage what's failing, run a full QA pass, set up testing for a project, or pick the right testing skill (playwright e2e, visual regression, API/contract testing, product-level QA planning, flaky UI test triage). This is a BRIDGE to the standalone `qa-skills` library (petrkindlmann/qa-skills); it routes to the installed suite and, when it's missing, installs it via /pro-core:pro-dev. Not for choosing test levels for one change, races, retries, contracts, database isolation or flaky unit and integration tests (use `verification-strategy`), focused Vitest unit tests (use `vitest`) or one-off interactive browser checks (use `agent-browser`).
---

# QA Suite — bridge to `qa-skills`

This is a **bridge, not a vendored library.** The broad QA capability is the standalone [`qa-skills`](https://github.com/petrkindlmann/qa-skills) collection (50 skills at the pinned commit, MIT) — its own router (`qa-do`, `qa-start`) plus the leaf skills (`playwright-automation`, `visual-testing`, `api-testing`, `contract-testing`, `test-strategy`, `test-planning`, `risk-based-testing`, `test-reliability`, `qa-project-context`, …). That library is **not copied into this marketplace**; it's installed on demand via the `npx skills` ecosystem.

## How to use the bridge

1. **Check whether `qa-skills` is installed.** Look for its skills at user scope (`~/.claude/skills/`) or project scope (`.claude/skills/`) — e.g. `qa-do`, `qa-start`, `playwright-automation`.
   - **If present:** defer to the installed suite. `qa-do` is its task router and `qa-start` sets QA up in a project — hand off to them; they own the routing within testing. Don't re-implement that here.
   - **If absent:** tell the user the suite isn't installed, then run **`/pro-core:pro-dev install`** (or directly: `npx skills add petrkindlmann/qa-skills -y --agent claude-code --skill <skills>` — the `-y`/`--agent`/trailing `--skill` flags are required to install non-interactively into `.claude/skills/`; bare skill names trigger the interactive picker). Offer the focused native skills in the meantime: `vitest` (unit/component), `agent-browser` (interactive browser check), `storybook-interactions`.
2. **Defer to `qa-skills` for the actual work.** Do not reimplement its skills or references in this repo — the point of the bridge is that the library updates independently.

## What stays native in `pro-testing`

These are **not** part of the bridge — they're first-class pro-testing skills, always available:

- **`verification-strategy`** - the per-change plan: risk, the cheapest level that can see each failure, and an honest native, optional or unavailable label. Its sidecars cover contracts, integration and database isolation, races and idempotency, property and mutation testing, flaky-test diagnosis, performance baselines and resilience. The bridged `test-strategy` and `risk-based-testing` plan a product or a quarter; this one plans a change, so route "what tests does this PR need" and "why is this test flaky" here and hand a whole-project QA setup to the bridge.
- **`vitest`** — focused Vitest v4 unit/component testing for TS React/Next.js.
- **`agent-browser`** — interactive, one-off browser verification (durable axis: interactive vs. committed regression suite).
- **`storybook-interactions`** — Storybook interaction tests.

## Keeping the suite installed and current

Use **`/pro-core:pro-dev [check|install|update]`** (in pro-core):

- `/pro-core:pro-dev check` — report which qa-skills are installed and where.
- `/pro-core:pro-dev install` — `npx skills add petrkindlmann/qa-skills <curated subset>`.
- `/pro-core:pro-dev update` — re-add the subset **and** `claude plugin update` for the pro-dev stack.

## Why a bridge, not a vendored library

Carrying `qa-skills` in-repo (the prior approach) meant maintaining a ~1.8 MB / 176-file tree and re-syncing on every upstream change. Bridging removes that maintenance entirely and lets the suite track upstream on its own cadence. The trade-off: the qa-skills don't exist or trigger in a project until `/pro-core:pro-dev install` has run there.

---

_Bridge to the standalone [`qa-skills`](https://github.com/petrkindlmann/qa-skills) library (MIT). No upstream content is vendored here — this file is an original pointer/router. Install and license terms are governed by `qa-skills` itself._
