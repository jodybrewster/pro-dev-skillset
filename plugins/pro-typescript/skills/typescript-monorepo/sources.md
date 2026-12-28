# Sources

Fetched with `curl -sL` and read for facts; the prose in this skill is original.

- https://pnpm.io/workspaces - checked 2026-12-28. Used for `pnpm-workspace.yaml`, the `workspace:` protocol and its rewrite on publish.
- https://www.typescriptlang.org/tsconfig/ - checked 2026-12-28. Used for `composite` and module resolution settings.

Fetch attempts for the Turborepo internal packages page and the changesets introduction returned 404 on 2026-12-28, so statements about Turborepo, Nx and changesets are general and say to check current documentation.

Added in the depth pass, checked 2026-12-28:

- https://pnpm.io/catalogs - the `catalog:` protocol and where it may be used.
- https://turborepo.com/docs/crafting-your-repository/caching - task inputs and outputs, remote cache, `--dry`, undeclared outputs.
- https://turborepo.com/docs/reference/run - `--affected`, `--dry`, `--summarize`.

Not fetched: Nx equivalents, changesets and registry provenance setup and strict environment variable modes per tool version.
The monorepo decision table and the stale-hit checks are judgement.
