# Strictness migration playbook

Depth for [SKILL.md](SKILL.md).
Flag meanings are in [strict-config.md](strict-config.md).
This note is the plan for getting a large codebase there without a freeze.

## Decide the goal and the cost first

1. Measure.
   In a scratch `tsconfig.strict.json` that `extends` the real one, turn on the target flags and count errors with `tsc --noEmit -p tsconfig.strict.json | grep -c "error TS"`.
   Count per flag by enabling one at a time.
2. Bucket the errors by file and by code (`TS2532` object possibly undefined, `TS7006` implicit any, `TS2322` not assignable).
   A few hundred errors from one helper and its callers is a different job from ten thousand spread everywhere.
3. State the end state: `strict` repo-wide, plus which extra flags, by when and what blocks a new violation in the meantime.
4. Say what you could not count: files excluded by `include`, generated code, JavaScript files under `allowJs`.

## Ratchet, not big bang

| Mechanism | How | Fits | Failure mode |
| --- | --- | --- | --- |
| Per-package or per-directory tsconfig | a strict config for the done set; an `exclude` list that only shrinks | monorepos, clear directory ownership | the exclude list grows when nobody owns it |
| Error baseline | store the current error list; CI fails on any error not in it (tools such as `betterer` or a script on `tsc` output) | one large package with scattered errors | baseline churn on line moves unless keyed by file and code |
| Strict-by-default for new files | a lint rule or config that applies strict to files newer than a date | fast-moving teams | old files never get fixed |
| `// @ts-expect-error` budget | each suppression carries a reason and the count is checked in CI, never allowed to rise | the last stubborn errors | reasons become noise |

Use `@ts-expect-error`, never `@ts-ignore`: it fails when the error goes away, so debt cannot hide.
Do not add suppressions to hit a deadline and keep the count visible in a dashboard or a CI step.

## Order that minimises thrash

1. Cheap flags with few errors: `noImplicitOverride`, `noFallthroughCasesInSwitch`, `useUnknownInCatchVariables`, `noImplicitReturns`.
2. `noImplicitAny` before `strictNullChecks` in a JavaScript-origin codebase because untyped values hide null bugs; the reverse order in a codebase whose types are already thorough and whose bugs are null crashes.
   Pick by the incident history, not by habit.
3. `strictNullChecks`: start at the leaves (utilities, mappers), then the code that calls them and finish at the edges.
4. `noUncheckedIndexedAccess`: expect the most mechanical errors; fix with `for...of`, `.at()`, `Map` or a narrowing guard, not with `!`.
5. `exactOptionalPropertyTypes`: last, after dependencies' types accept it.

## Fix patterns that stay fixed

| Error shape | Right fix | Wrong fix |
| --- | --- | --- |
| `x` possibly undefined after a lookup | model the miss: return `T | undefined` and handle it or use a `Map` with a guard | `x!` or `as T` |
| implicit any parameter in a callback | type the parameter from the API or a generic on the caller | `any` |
| catch variable is `unknown` | narrow with a type guard or `instanceof` or wrap in a typed error helper | `catch (e: any)` |
| property not initialised | initialise in the constructor, make it optional or restructure so the value comes from the constructor | `!:` on every field |
| JSON from outside typed by assertion | parse with a schema (see [runtime-validation.md](runtime-validation.md)) | `as Foo` |
| third-party module with no types | a local `declare module` with the used surface only or the `@types` package | `declare module 'x'` returning any for the whole module |

A non-null assertion or an `as` cast is a claim the compiler cannot check.
Track their count; a migration that replaces errors with assertions has moved the bug, not fixed it.

## Keeping behaviour safe

- Change types and logic in separate commits, so a revert is clean.
- Tests run on every commit of the migration.
  If coverage is thin around a module, add characterisation tests before touching its null handling; a newly required check can change what the code does.
- Mechanical codemods (add `| undefined`, add guards) are fine when reviewed on a sample and run with tests; never accept a bulk `!` insertion.
- Watch emitted code differences when flags such as `verbatimModuleSyntax` or `useDefineForClassFields` change: they alter output, not only checking.

## Monorepo notes

- Put the strict base in a shared config package and have each package `extends` it; the exclude list lives in the package, not the base.
- With project references, a package cannot be strict while its upstream is loose without errors at the boundary; migrate leaves first (see [typescript-monorepo](../typescript-monorepo/SKILL.md)).
- Measure `tsc -b` time before and after; extra inference work from newly typed code can add minutes in a big graph.

## What to report

The current error count per flag, the plan order with owners, the ratchet mechanism chosen and why, the count of assertions and suppressions at start and the date each is expected to fall to zero.
Mark any count you could not measure as UNKNOWN.

## When to ask first

Ask what the release cadence is, who owns each directory, whether generated code is committed and whether there is a record of production errors that a flag would have caught before choosing the order.
