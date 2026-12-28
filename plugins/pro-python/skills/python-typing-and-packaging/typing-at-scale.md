# Typing at scale

Detail for [SKILL.md](SKILL.md) and an extension of [typing.md](typing.md).
Checker flags and behaviour change between releases.
Read the mypy and pyright documentation for the installed version (see [sources.md](sources.md)).

## Adopt in a large codebase without a flag day

The goal is a number that only goes down and a boundary that is always strict.

1. Measure: run the checker with the strictest config on a copy and count errors per package.
   A table of package, error count and lines of code shows where to start.
2. Choose the boundary: public API, domain models and anything that parses input go strict first.
   They are where a wrong type costs the most and where annotations help callers.
3. Baseline the rest.
   Use per-module overrides (`[[tool.mypy.overrides]]`) or the checker's baseline feature so existing errors do not block and new code in those modules is held to the standard.
4. Ratchet in CI: fail when the count of errors, `# type: ignore` or `Any` rises and lower the threshold with each PR that removes some.
5. Retire overrides module by module.
   An override with no owner and no date is permanent.

## Choosing the checker

| Consideration | mypy | pyright |
| --- | --- | --- |
| Incremental runs on a big repo | Daemon mode keeps state between runs | Watches and re-checks quickly by design |
| Editor integration | Language server via plugins | The engine behind a widely used language server |
| Strictness model | `strict` bundles flags; per-module overrides are mature | `strict` per path with a config; inference is more aggressive |
| Plugins | Plugin API (for example for ORMs and Pydantic) | No plugin API; relies on the typing spec and stubs |
| Disagreements | Differ on edge cases (narrowing, overloads, `Self`) | Same |

Pick one as the CI authority.
Running both is acceptable only when someone owns the disagreements, otherwise developers learn to quiet whichever complains.

## Patterns that pay for themselves

- `Protocol` at consumer boundaries so tests and alternate implementations need no inheritance.
- `TypedDict` or a dataclass for fixed-shape records instead of `dict[str, Any]`.
- `NewType` for identifiers (`UserId`, `OrderId`) where mixing them up has cost.
- `Literal` and enums for closed sets; exhaustiveness check with `assert_never` in the fallthrough.
- `TypeGuard` or `TypeIs` for validators that narrow, with the rule written next to them.
- `ParamSpec` and `Concatenate` for decorators, so a decorator does not erase the wrapped signature.
- `@overload` only when the return type depends on an argument value or type and test the overloads with the checker's own revealing helpers.
- `Self` for fluent and factory methods.
- `Final` and frozen dataclasses for constants and value objects.

## Where types leak

| Leak | Symptom | Fix |
| --- | --- | --- |
| Untyped third-party library | `Any` flows into your code | Install the stubs package or write a minimal local stub; wrap the call in one typed function |
| `json.loads` result | `Any` throughout | Validate once into a model at the edge |
| Decorators without `ParamSpec` | Wrapped functions become `Callable[..., Any]` | Type the decorator |
| `**kwargs: Any` pass-through | Caller errors undetected | `Unpack[TypedDict]` for known keys |
| `cast` | Lies to the checker | Allow only next to the runtime check that justifies it |
| Variance mistakes | `list[Dog]` is not `list[Animal]` | Use `Sequence` or a protocol for read-only parameters |
| `type: ignore` without a code | Hides new errors on the same line | Require an error code and a reason |

## Libraries

- Ship `py.typed` and test the public API with the checker as a consumer would see it, from the built wheel.
- Do not export private types through public signatures.
- Test the floor Python version in CI with the checker's version flag.
- Changing a public type annotation is an API change; treat tightening a parameter or loosening a return as breaking.

## Runtime and static together

Static types do not validate input.
Use a validating model at the boundary and static types inside.
Libraries that read annotations at run time (Pydantic, FastAPI, dataclass utilities) break under some postponed-annotation setups, so test on the floor version.

## Diagnosing a "typed" codebase that still breaks

1. Count `Any`, `cast` and `type: ignore` per package.
2. List the public functions with `Any` in the signature.
3. Check the checker config is the one CI runs (a stricter local config hides nothing, a laxer CI config hides everything).
4. Look at the failing production error and ask which type would have caught it.
   If none, the gap is validation, not typing.

Red herring: a high annotation coverage figure.
Coverage counts annotated signatures, not trustworthy ones; `-> Any` is annotated.

## What to ask when evidence is missing

- Which checker does CI run and with which config file?
- Is this an application or a published library?
- Who owns the baseline and when is it reviewed?

## Failure modes

- Enabling strict globally, getting 4,000 errors and adding `# type: ignore` to all.
- Two checkers with different configs and no owner.
- Annotating `-> dict` and calling it typed.
- A stub package version that drifts from the library it describes.
