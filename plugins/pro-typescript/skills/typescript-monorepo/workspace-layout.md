# Workspace layout and dependency direction

## Layout

```
apps/            deployed things: web apps, services, workers, CLIs
packages/        libraries used by more than one app or published
tooling/         build, lint and test config packages
pnpm-workspace.yaml
turbo.json or nx.json
tsconfig.base.json
```

A workspace is declared with `pnpm-workspace.yaml` (`packages:` globs) or the `workspaces` field in the root `package.json` for npm.
pnpm links workspace packages with the `workspace:` protocol, for example `"@larkspur/pricing": "workspace:*"` and rewrites it on publish (as documented by pnpm on 2026-12-28).
The root `package.json` is private and holds only the tooling and scripts that run across packages.

## Package kinds and allowed edges

| Kind | May depend on | May not depend on |
| --- | --- | --- |
| app or service | libraries, config packages | other apps |
| library | lower libraries, config packages | apps, higher libraries |
| contracts (schemas and types) | nothing in the repo except a validation library | libraries with behaviour, apps |
| tooling and config | nothing in the repo | everything else |

Draw the layers for the repo at hand and write them in one file the lint config reads.
Edges go down, never up and never sideways inside an app layer.
A cycle is always a defect: extract the shared part into a package below both.

## Internal and published packages

- Internal: private, never versioned independently, consumed by `workspace:*`.
  Most packages should be this.
- Published: a name, a version, a public `exports` map, a `files` list, a licence, a changelog and a consumer outside the repo.
  Mark everything else `"private": true` so it cannot be published by accident.
- A package is promoted from internal to published on demand, not in advance.

## Public surface

- One entry point per package (`exports["."]`) and a few named subpaths when a consumer needs them.
- Anything not exported is private; with `exports`, an import of `@larkspur/pricing/src/x` fails in Node and in TypeScript with `nodenext` or `bundler` resolution.
- Do not re-export a third party's types from a package unless it is part of the contract.
- A barrel file (`index.ts` re-exporting everything) can pull large trees into a bundle; export what is public and check the bundle when a client uses the package.

## Dependency declarations

- Each package declares what it imports, in the right field: `dependencies` for runtime, `devDependencies` for build and test, `peerDependencies` for things the consumer must provide once (a framework, a React version).
- Keep one version of a shared third party across the workspace through the package manager's catalog, overrides or a single root pin; check the manager's current documentation for the feature name.
- Do not rely on hoisting.
  pnpm's strict node_modules layout surfaces an undeclared dependency as an install-time or run-time error, which is the behaviour to keep.

## Shared config

- `tsconfig.base.json` holds strictness and language settings that every package shares (see [strict-config.md](../typescript-modelling/strict-config.md)).
  Each package's tsconfig `extends` it and sets `module`, `moduleResolution`, `outDir` and `include` for itself.
- Lint, formatter and test config live in a tooling package or the root, imported by each package.
- A package may override a rule only with a comment saying why.

## Ownership

- Each package has an owner in `CODEOWNERS` or a README line.
- A package without an owner is the first candidate to merge or delete.
- Cross-owner changes go through the owner's review, which is the main use of the boundary.
