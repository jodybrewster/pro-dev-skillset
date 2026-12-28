# Boundaries, builds and versioning

## Source or built output

Two ways for a library to be consumed inside the repo:

- Source: `exports` points at `.ts` files and the consumer's bundler or runtime compiles them.
  No library build step, instant edits, one compile graph.
  It needs every consumer to compile TypeScript with compatible settings and it cannot be published as is.
- Built: the library compiles to `dist` with declarations and `exports` points there.
  Works for any consumer and for publishing.
  It needs a build before the consumer's type check and an incremental build to stay fast.

Choose source for internal libraries whose consumers share a toolchain.
Choose built for anything published or consumed by a plain Node process.
Do not mix inside one package: `types` pointing at `src` while `import` points at `dist` gives a type check that passes against code that does not run.

## Project references

Project references let `tsc --build` compile packages in dependency order and incrementally.

- Each referenced package sets `"composite": true` (which forces `declaration` on and requires every source file to be matched by `include` or `files`; it does not set `outDir`, so set one per package).
- The consumer lists `"references": [{ "path": "../pricing" }]`.
- The root tsconfig has `"files": []` and references every package so `tsc --build` at the root walks the graph.
- A reference cycle is an error, which makes it a boundary check as well as a speed feature.
- References are for the type check and the build; a bundler still needs resolution through `exports` or aliases.
- Check current TypeScript documentation for the interaction with `noEmit` and with newer build modes.

## Task runners

Turborepo and Nx both run package scripts in graph order, cache results by inputs and run only what a change affects.

- Declare each task's inputs and outputs; a missing output means a cache that restores nothing and a missing input means a stale cache hit.
- Make `build` depend on the build of dependencies, expressed through the tool's dependency syntax.
- Run lint, type check and test as separate tasks so failures point at one cause.
- Cache keys include environment variables only when declared; an undeclared variable that changes output is a stale-cache bug.
- Use remote caching only with the team's agreement on where artifacts are stored; they can contain secrets if a build embeds them.
- In CI run the affected set against the merge base and run the full set on the default branch on a schedule to catch drift.
- Pick one runner.
  Nx offers module boundary lint rules by tag; Turborepo leaves boundaries to lint and the package manager.
  Check each tool's current documentation for the feature set.

## Enforcing boundaries

- Lint rule: an import from a path outside the package's own folder or from a package not in its `package.json` fails.
- `exports` maps hide internals from consumers.
- A graph check in CI fails on a cycle, on an app-to-app edge and on an undeclared dependency.
- Test the rules: a deliberately bad import in a fixture proves the lint catches it.

## Versioning and releases

- Internal packages need no version bump; they ship with the repo.
- For published packages, record intent per change with a changeset file (a tool such as changesets) naming the packages and the bump level.
- A release step turns the changesets into versions and changelog entries, bumps dependents that need it and publishes.
- A breaking change to `exports` or a type is a major bump.
- Keep generated changelogs generated; do not edit them by hand.
- Publish from CI with provenance where the registry supports it, using a token from the platform's secret store and not from a local machine.
- A published package must not depend on a private workspace package; the pack step catches this when it lists dependencies.

## Migration order for a repo with tangled packages

1. Draw the real graph, including relative imports.
2. Add the lint rule in warn mode and count violations.
3. Break cycles first by extracting a package below both.
4. Remove app-to-app imports by moving shared code into libraries.
5. Switch the lint rule to error and turn on the CI graph check.
6. Only then tune builds and caches; speeding up a tangled graph hides the problem.
