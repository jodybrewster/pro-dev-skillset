# qa-skills (bridged)

`pro-testing` **bridges** to the QA skills library rather than vendoring it. The broad
suite is installed on demand from upstream; this plugin ships only a thin router skill
(`qa-suite`) and an install/update command (`/pro-core:pro-dev`, in pro-core).

- Upstream repository: `https://github.com/petrkindlmann/qa-skills`
- Upstream license: MIT (governed by the upstream repo; nothing is copied here)
- Distribution: `npx skills add petrkindlmann/qa-skills <skills>` (the `npx skills` ecosystem)
- Local plugin: `pro-testing`

History: this library was previously **vendored** under `upstream/qa-skills/` (43 skills,
~1.8 MB) with 11 delegating shims. It was converted to a bridge to eliminate the
re-pull/re-copy/version-bump sync tax. See `docs/plans/QA-SKILLS-BRIDGE-PLAN.md` in the pro-dev-skillset repo.

## How the bridge works

- **`qa-suite`** (skill) — the entry point. Triggers on QA-suite intent, routes to the
  *installed* qa-skills (`qa-do`/`qa-start` own the routing within testing), and tells the
  user to `/pro-core:pro-dev install` when the suite is absent.
- **`/pro-core:pro-dev [check|install|update]`** (command) — manages the external suite via
  `npx skills add petrkindlmann/qa-skills …` and runs `claude plugin update` for the stack.

## Curated testing-core subset (what `/pro-core:pro-dev install` pulls)

`qa-do`, `qa-start`, `qa-project-context`, `playwright-automation`, `visual-testing`,
`api-testing`, `contract-testing`, `test-reliability`, `test-strategy`, `risk-based-testing`,
`test-planning`, `database-testing`, `test-data-management`, `performance-testing`,
`chaos-engineering` (fifteen). The full upstream library has 50 skills at the pinned commit (8dc687d).

## Native pro-testing skills (NOT bridged)

- **`verification-strategy`** (original to this marketplace) - per-change risk-based plan with sidecars on contracts, database isolation, races, property and mutation testing, flaky-test diagnosis, performance and resilience. Not the upstream skill of the same name, which plans a product or a quarter and is reachable through the bridge.
- **`vitest`** (PaulRBerg/agent-skills, MIT) — focused Vitest v4 unit/component testing.
- **`agent-browser`** (vercel-labs, Apache-2.0) — interactive verification axis (vs.
  `playwright-automation`'s committed-regression-suite axis, now installed via the bridge).
- **`storybook-interactions`** (peterknezek/skills, MIT) — Storybook interaction tests.

## Territory boundaries (don't install over an owner)

Some upstream skills are intentionally left to other plugins; prefer the owner and don't
route to the bridged version when one exists:

- `unit-testing` → `vitest` (this plugin) owns focused Vitest TS/React.
- `security-testing` → `pro-security` (shipped).
- `ci-cd-integration`, `release-readiness` → `pro-ship` (shipped).
- `accessibility-testing` → `pro-design`.

## Maintenance

None for the library itself — it tracks upstream independently. Updating the **curated
subset list** (if upstream renames/adds skills) means editing the `qa-skills` row's subset in `plugins/pro-core/registry/engines.json` and the
`qa-suite` skill, then bumping `pro-testing` (version-bump law).
