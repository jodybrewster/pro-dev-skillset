# Sources

Fetched with `curl -sL` and read for facts; the prose in this skill is original.

- https://www.typescriptlang.org/tsconfig/ - checked 2026-12-28. Used for the members of `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `useUnknownInCatchVariables`, `verbatimModuleSyntax`, `isolatedModules` and `noImplicitOverride`.
- https://zod.dev/basics - checked 2026-12-28. Used for parse, `safeParse` and `z.infer`.
- https://valibot.dev/guides/introduction/ - checked 2026-12-28. Used for the modular design claim.

Compiler and library behaviour changes between versions; check current documentation for the version the repo pins.

Added in the depth pass, checked 2026-12-28:

- https://github.com/microsoft/TypeScript/wiki/Performance - interfaces over intersections, base types over unions, `extendedDiagnostics`, `--generateTrace`, `@typescript/analyze-trace`, `traceResolution`, `explainFiles`, project references for large workspaces and the note on native previews.
- https://www.typescriptlang.org/tsconfig/ - flag definitions used in the migration order.

Not fetched, written from general practice and to be checked against the TypeScript version in the repo: `NoInfer`, `const` type parameters, `isolatedDeclarations`, variance annotations, Vitest `expectTypeOf`, `tsd`, the OpenAPI breaking-change table and pact-style contract testing.
The strictness migration order and the ratchet mechanisms are judgement.
