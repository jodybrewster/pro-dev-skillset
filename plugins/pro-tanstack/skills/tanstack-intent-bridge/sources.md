# Sources - tanstack-intent-bridge

Checked 2026-12-28.

## Read without executing

- `npm view @tanstack/intent@0.5.7 bin version license`: bin `intent` at `dist/cli.mjs`, version 0.5.7, license MIT.
- `npm pack @tanstack/intent@0.5.7` into an empty temp directory, then read `README.md`, `package.json` and the `dist` command files (`command-*.mjs`, `list-*.mjs`, `load-*.mjs`, `source-policy-*.mjs`, `cli.mjs`).
  Nothing from the package was executed.

## What the package confirmed

- `list [--json] [--global]` and `load <package>#<skill> [--json|--path]` read the local install and print.
  Neither writes a file.
  Only the staleness code (reached through `maintainer stale`) calls the network.
- `install` without `--map` reads `package.json#intent.skills`.
  When it is absent (or `--review` is passed) a terminal is required, otherwise the command fails with "Run `intent install` in an interactive terminal".
  It then writes the allowlist to `package.json` and a managed guidance block to `AGENTS.md` by default (other supported files are `CLAUDE.md`, `.cursorrules` and `.github/copilot-instructions.md` when they already hold the block).
  `--dry-run` and `--print-prompt` exist.
- `hooks install [--scope project|user] [--agents copilot,claude,codex|all]` writes agent hook config, for Claude Code `.claude/settings.json`.
- With no allowlist every discovered skill surfaces and a migration notice prints.
- `npx` can run it without adding the package to `package.json`.

## What the package itself shows

- The 0.5.7 README and code run through `npx` with no local install.
  A consumer repo usually does not depend on `@tanstack/intent`, so the first `npx` run fetches and runs the package from npm.
- `list` and `load` need no network once the package is present.
  Only the staleness code does.
- `install` is interactive.
  It fails in a non-interactive shell only when no allowlist exists yet.

## Pages and repos

- https://tanstack.com/intent (overview, consumer quick start, trust model).
- https://github.com/TanStack/intent (MIT, Copyright (c) 2025-present Tanner Linsley).
- https://www.npmjs.com/package/@tanstack/intent (version 0.5.7 pinned here).
- `npm pack @tanstack/start-client-core` (1.170.42) listing `skills/start-core/*` confirmed a Start skill set ships in that package: execution-model, server-functions, middleware, server-routes, auth-server-primitives and deployment.
