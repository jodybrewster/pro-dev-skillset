# ADR-0031: Specialist plugins are opt-in domains marked in their manifest

Status: proposed
Date: 2026-12-28
Decided by: the maintainer

## Context

The marketplace is growing deep expertise that only some projects need: architecture, marketing analytics, a cloud, database engineering, languages, platform engineering, AI and mobile.
Each of these is installed per project when the work calls for it.
None belongs in `pro-dev-starter`, because every enabled skill costs context and routing accuracy in every session (ADR-0013).

ADR-0013 names five kinds of plugin: domain, method, layer under a domain, stack and gate.
Most of the new plugins fit one of them: `pro-marketing` is a domain beside `pro-dev`, `pro-architecture` is a layer under the dev domain and a language or cloud plugin is a stack.
What they share is how they are installed and checked, which ADR-0013 does not say.
`tests/check.mjs` had two hand-kept lists for that: the plugins `pro-dev-starter` may leave out and the plugins the `using-pro-dev` router need not list.
Every new plugin would edit both lists, so parallel pull requests would conflict on the same lines.

## Decision

A specialist plugin is a plugin of any ADR-0013 kind that is opt-in by design and declares the `specialist` keyword in `.claude-plugin/plugin.json`.

- It is never a dependency of `pro-dev-starter` or of any other plugin.
- It works with no other specialist installed and with no methodology plugin installed.
- The `using-pro-dev` router does not list its skills; a specialist's skills route on their own descriptions.
- It carries its own commands under its own namespace, its own Codex manifest and its own routing cases, like any plugin.
- A methodology may use a specialist when it is installed and must say when one that would apply is not; that mechanism is decided separately.

`tests/check.mjs` reads the keyword instead of a list: the `pro-dev-starter` coverage check and the router's inverse-drift check skip a plugin that declares it.
The keyword never exempts a plugin from any other check.

## Consequences

Adding a specialist plugin no longer touches `tests/check.mjs`.
The keyword is a claim a reviewer checks: a plugin that most installs would want is not a specialist and belongs in the starter or a layer.
The layer test of ADR-0013 still decides where a skill goes; the keyword only says how the plugin is installed.
Reverse it if the router needs to know specialists by name, for example to offer one when a task matches and it is not installed.

## Enforced by

- [`tests/check.mjs`](../../tests/check.mjs) `isSpecialist()`, used by the `router` and `pro-dev-starter` checks.
