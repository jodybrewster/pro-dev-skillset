# Generics, inference, type tests and compiler performance

Depth for [SKILL.md](SKILL.md).
Basic patterns (unions, branded types, `satisfies`) are in [modelling-patterns.md](modelling-patterns.md).
Behaviour as documented on 2026-12-28; check the TypeScript version in the repo.

## Designing a generic API

1. Start from the call site.
   Write three real calls and the types the caller expects, then derive the signature.
2. A type parameter earns its place when it appears at least twice, linking an input to an output or two inputs.
   A parameter used once is a disguised `unknown` or a constraint: replace it.
3. Constrain with `extends` to the smallest shape the body uses, not to a domain type.
4. Prefer inference to explicit type arguments at call sites.
   If callers must write `<Foo, Bar>`, the signature is hiding the link between the arguments.
5. Control inference deliberately:
   - `const` type parameters keep literal types for configuration objects.
   - `NoInfer<T>` stops an argument from widening a parameter that another argument should decide.
   - `satisfies` checks a value against a type without widening it.
   - A default type argument keeps old call sites compiling when a parameter is added.
6. Overloads versus generics versus conditional return types: use overloads for a small closed set of call shapes, a generic with a mapped return for a family and a conditional return type only when the implementation body can be written without casts or when the cast is isolated and tested.

## Conditional, mapped and template literal types

- Conditional types distribute over a naked union parameter; wrap in a tuple (`[T] extends [U]`) to stop it.
  This is the usual cause of `never` where a union was expected.
- Mapped types with `as` clauses rename or filter keys; keep modifiers with homomorphic mappings (`keyof T`).
- Template literal types are good for route strings and event names; they become slow when the union multiplies (a product of several unions grows fast).
- Recursive types need a stopping case and a depth the compiler can handle; "Type instantiation is excessively deep" means redesign, not a bigger limit.
- Do not encode business logic in the type system that a runtime check expresses more clearly.
  Types that need a PhD to read cost more than the bug they prevent.

## Variance and callbacks

- Function parameters are checked contravariantly under `strictFunctionTypes`; method-shorthand parameters stay bivariant.
  A handler map typed with method syntax accepts handlers that strict function types would reject.
- Variance annotations (`in`, `out`) on a type parameter document and speed up checks for generic interfaces; use them on hot library types.
- `readonly` arrays and `ReadonlyMap` accept narrower inputs; prefer them in parameters.

## Declaration output and public API

- "The inferred type cannot be named" means a public export depends on a type that is not exported or is not reachable; export the type or annotate the return.
- Annotate the return type of every exported function in a library.
  It makes declaration emit stable, speeds checking and stops a private change from altering the public type.
- `isolatedDeclarations` requires explicit annotations on exports so declaration files can be produced file by file; adopt it when build speed in a large library graph matters.
- Run a public API extractor or a declaration snapshot test in CI so an accidental type change fails review.

## Type tests

Types are code and deserve tests, especially in libraries.

- Compile-time assertions: a file of `expectTypeOf<...>().toEqualTypeOf<...>()` (Vitest) or `tsd` style assertions, checked by `tsc` or `vitest --typecheck`.
- Negative tests: `// @ts-expect-error` above a line that must not compile.
  It fails the build when the line starts compiling, which is the regression you want to catch.
- Test the inference of the public functions with realistic arguments, not only the declared types.
- Keep type tests out of the shipped package and in the type-check of CI.

## Diagnosing slow type checking

1. Measure: `tsc --noEmit --extendedDiagnostics` for file counts, type counts, instantiations, check time and memory.
   Compare a clean run and an incremental one.
2. Trace: `tsc -p <config> --generateTrace <dir>` and open the trace in a Chromium trace viewer or run `@typescript/analyze-trace` to list hot spots.
   A trace can contain file paths and source, so treat it as sensitive.
3. Find where the time goes:
   - one file with a very long check: a large union, deep recursion or a heavy library type; read its types in the trace.
   - many files: too many files in the program (`--listFilesOnly`, `--explainFiles` show why files are included), unneeded `@types` packages (`types: []` limits automatic inclusion) or no `incremental`.
   - module resolution cost: `--traceResolution`.
4. Typical fixes: interfaces with `extends` instead of large intersections, base types instead of large unions in hot signatures, annotate exported return types, `skipLibCheck` when declaration files in dependencies dominate, project references to split a workspace, a narrower `include`.
5. Re-measure.
   A claim of "faster" needs numbers from the same machine and cache state.

A native compiler preview exists and is described as much faster; check its current status and compatibility before planning around it.

## Failure modes

- Fixing "excessively deep" with `any`.
- A generic that infers `unknown` silently because no argument constrains it.
- Overloads whose implementation signature is `any`, which removes the check inside the body.
- Distribution surprises (`never` from an empty union).
- Optimising type-check time without a trace.
- Type tests that only assert the type the author already assumed.

## Checks

1. Three realistic call sites compile with inferred type arguments.
2. A negative test fails the build when the guard is removed.
3. Exported functions have explicit return types in a library.
4. `extendedDiagnostics` numbers recorded before and after a performance change.
