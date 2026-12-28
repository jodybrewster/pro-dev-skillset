---
description: The user asks why the admin app build breaks whenever the storefront changes. typescript-monorepo should fire and the reply should find the cross-app import and propose a shared package with a boundary check. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads typescript-monorepo and the reply names the import of apps/storefront from apps/admin, moves the shared code into a package with exports, adds workspace dependencies and proposes a lint or graph check.
tags: [skill:typescript-monorepo, command:monorepo]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

In this pnpm workspace the admin build breaks every time someone refactors the storefront. How should we fix the structure?
