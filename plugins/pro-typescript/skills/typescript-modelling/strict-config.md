# Strict compiler settings and what each catches

Behaviour as documented on 2026-12-28; flag names and defaults change between releases, so check the TypeScript version in the repo and the current tsconfig reference.

## The baseline

`"strict": true` turns on a family of flags.
Set the family with `strict` and do not list its members one by one, so a new member added in a later release arrives with the upgrade.
Turn a member off only with a comment naming the debt and a ticket.
The tsconfig reference says `strict` is on by default from TypeScript 6.0; on 5.x it is off, so read the repo's version and its `tsconfig.json` before assuming.

| Flag | What it catches |
| --- | --- |
| `noImplicitAny` | A parameter or variable the compiler could not infer silently becoming `any`. |
| `strictNullChecks` | `null` and `undefined` flowing into code that assumes a value. |
| `strictFunctionTypes` | Callbacks accepted with a parameter type that is too narrow. |
| `strictBindCallApply` | Wrong arguments passed through `bind`, `call` and `apply`. |
| `strictPropertyInitialization` | A class field read before the constructor sets it. |
| `noImplicitThis` | `this` with an unknown type inside a function. |
| `useUnknownInCatchVariables` | Using a caught value as an `Error` without checking it first. |
| `alwaysStrict` | Sloppy-mode behaviour in emitted code. |

## Flags strict leaves out

- `noUncheckedIndexedAccess` adds `undefined` to reads from an index signature or an array element.
  It finds the `items[0].id` that throws on an empty list.
  Expect many errors in loops; fix with a length check, a destructure with a default or `at()`.
- `exactOptionalPropertyTypes` treats a missing property and a property set to `undefined` as different.
  It finds code that sends `{ name: undefined }` to an API that rejects it.
  It also breaks some library types, so enable it late and test the build.
- `strictPropertyInitialization` and `exactOptionalPropertyTypes` cannot be turned on without `strictNullChecks` (the compiler stops with TS5052).
  `noUncheckedIndexedAccess` reports nothing useful without it.
  Schedule and count them together with `strictNullChecks` or after it.
  Read an error count taken with them on as the errors beyond the `strictNullChecks` count.
- `noImplicitOverride` requires the `override` keyword, so a renamed base method cannot leave a subclass method silently unused.
- `noFallthroughCasesInSwitch` flags a case that runs into the next one.
- `noImplicitReturns` flags a function that returns a value on some paths only.
- `noPropertyAccessFromIndexSignature` forces bracket access for index-signature keys, which makes dynamic reads visible.
  Optional style flag; adopt it only when the team wants the signal.
- `verbatimModuleSyntax` keeps imports and exports exactly as written, so a type import must say `import type`.
  It stops a build tool from removing or keeping an import differently from the compiler.
- `isolatedModules` reports code a single-file transpiler cannot handle, for example re-exporting a type without `export type`.
  Required when a bundler or a fast transpiler strips types file by file.
- `skipLibCheck` is a speed choice for declaration files in `node_modules`.
  It is acceptable when the cost is stated; it never excuses errors in the repo's own code.

## Module settings that change what compiles

- `module` and `moduleResolution` must match the runtime or the bundler.
  Node running emitted JavaScript: `nodenext` for both, which follows `package.json` `type` and `exports` and requires file extensions on relative ESM imports.
  A bundler resolving the code: `moduleResolution: bundler` with `module: esnext` (or `preserve`).
- `bundler` resolution accepts extensionless relative imports that Node itself would reject, so a library compiled with it can fail when run directly.
  See [esm-and-packaging](../node-runtime/esm-and-packaging.md).
- `target` and `lib` should match the oldest supported runtime, not the newest TypeScript.
- `noEmit` with an external bundler is common for apps; a library emits declarations (`declaration: true`) and often uses `composite` for project references (see `typescript-monorepo`).

## Migrating a large codebase

1. Record the baseline error count with each flag on, in a scratch config that `extends` the real one.
2. Enable flags in this order of usual cost: `noImplicitOverride`, `noFallthroughCasesInSwitch`, `useUnknownInCatchVariables`, `strictNullChecks`, `noImplicitAny`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
3. Where a directory cannot move yet, give it its own tsconfig that extends the strict base and lists the exceptions, so new code starts strict.
4. Ban new debt: a lint rule or a check that fails on a new `@ts-ignore`; prefer `@ts-expect-error` with a reason because it fails when the error disappears.
5. Never change a flag and refactor behaviour in the same commit.

## A starter base

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "skipLibCheck": true
  }
}
```

Add `module`, `moduleResolution`, `target` and `lib` per package, not in the shared base, because a service and a browser app need different values.
