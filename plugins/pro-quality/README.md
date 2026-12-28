# pro-quality

The format-on-edit hook runs the repo's own formatter on every edit, on the edited file only.
Biome, Ruff, gofmt and rustfmt run automatically, because their configs are JSON or TOML and run no code.
Prettier and ESLint load their config as code, so they are off until you opt a repo in from a shell you approve: `python3 plugins/pro-quality/scripts/format-on-edit.py --allow` (`--disallow` undoes it, `--root DIR` names another repo).
The opt-in is a line in `format-on-edit.allow` in `CLAUDE_GUARD_DIR` or `~/.claude/hooks`, outside the repo, so an edit cannot grant it.
Until then the hook adds a one-line note naming the command, at most once per repo per day.
Even when opted in, Prettier and ESLint skip a file that is a tool config or `package.json` and skip while any Prettier or ESLint config or `package.json` between the file and the repo root is untracked or differs from HEAD.
The opt-in trusts the repo's `node_modules/`: a modified module there cannot be told from an install, so opt in only repos whose dependencies you installed.
It trusts the same way the modules a committed config imports, such as local ESLint rules or a Prettier plugin path.
Configs are matched by name prefix (`.prettierrc*`, `prettier.config.*`, `eslint.config.*`, `.eslintrc*`) plus `package.json`, so a new extension such as `.mts` is covered.
`--allow` refuses unless stdin is a terminal, so a session cannot opt itself in: run it yourself, for example with the `!` prefix.
The hook uses only tools installed in the repo's untracked `node_modules/` or `.venv/` or found in an absolute `PATH` entry, refuses any tool git tracks and never downloads one.

## Docs drift

The docs drift guard stops documentation falling behind the code in every repo that uses pro-quality.
A repo lists which code areas each doc describes in `docsDrift.map` in its committed `.claude/pro-dev.json`: `{"docsDrift": {"map": [{"code": ["apps/web/app/api/**"], "docs": ["docs/architecture/api.md"]}]}}`.
On `git push`, `gh pr create` and `az repos pr create` the hook `scripts/docs-drift-guard.py` reads the outgoing commits.
When a file matching a `code` glob changed and none of the `docs` globs of that entry changed, it names the code and the doc to update.
A repo with no map is left alone.
The mode follows the floor guard: warn by default, enforce when `mode.docs-drift` or `mode` holds `enforce` in `~/.claude/hooks` (or `CLAUDE_GUARD_DIR`).
A line `docs-drift-allow: <reason>` in a commit message of the range lets a change through that needs no doc change.
`python3 scripts/docs-drift-guard.py --check [--base <ref>] [--worktree]` runs the same rule from a shell or CI and exits 0 clean, 1 findings and 2 could not run.

`/pro-quality:docs-drift` sets a repo up: it proposes the map, writes `docsDrift` into `.claude/pro-dev.json`, copies `templates/docs-drift-check.py` to the repo as `scripts/docs-drift-check.py`, records the check in `CONSTRAINTS.md` and adds it to the CI checks stage.
The check script is mechanical and standard library only: settings the code reads against the example env file, routes against the API doc, dead links and paths in docs, `npm run` names that no package.json has and generated docs that differ from git.
`/pro-egm:drift` stays the periodic prose review of design docs against the code.
