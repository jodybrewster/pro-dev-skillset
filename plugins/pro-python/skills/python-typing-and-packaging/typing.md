# Typing in practice

Detail for [SKILL.md](SKILL.md).

## Checker choice

mypy and pyright both work.
Pick the one the repository already runs.
Two checkers in CI double the false-positive work and rarely add findings.
When starting fresh, pick one and write its command in the contributor docs.

`--strict` in mypy turns on a defined set of optional checks and the exact set may change between releases (as documented on 2026-12-28).
Pin the checker version in the lock file so a new release does not break CI on its own.

## Ratchet, not a big bang

1. Turn strict on for the newest package or the boundary package first.
2. Add per-module overrides for the legacy parts, each with a comment naming the owner.
3. Count `Any`, `type: ignore` and untyped defs in CI and fail on an increase.
4. Move one module a week from the override list into strict.

A global `ignore_errors = true` is the same as no checker.

## Where Any leaks

| Source | Fix |
| --- | --- |
| `json.loads` result | Parse into a model or a `TypedDict` at the edge |
| `**kwargs: Any` passthrough | A `TypedDict` with `Unpack`, or explicit parameters |
| Untyped third-party package | Install the stubs package or write a minimal stub file; do not ignore the whole package |
| `dict[str, Any]` records | `TypedDict`, `dataclass` or a model |
| Decorators with no `ParamSpec` | Annotate with `ParamSpec` and `TypeVar` so the wrapped signature survives |
| `Callable[..., Any]` | A `Protocol` with `__call__` or a precise `Callable` |
| `cast` | Prefer narrowing with `isinstance` or a guard; a cast is a promise the checker does not verify |

## Shape of data

- `TypedDict`: a dict that already exists in the wild (JSON, a library API) and stays a dict.
- `dataclass`: internal records with behaviour and no validation need. Use `frozen=True` and `slots=True` when mutation is not needed.
- `NamedTuple`: small immutable tuples that unpack.
- Pydantic model: untrusted input, configuration, API bodies.
  Validation runs at construction, so building models in a tight loop costs time; measure before deciding.
- Do not convert between three shapes in one request path unless each hop has a reason.

## Protocol or ABC

A `Protocol` describes what the caller uses.
It lets a test double satisfy the type with no inheritance.
An ABC fits when subclasses share real behaviour or must register.
Mark a protocol `runtime_checkable` only when `isinstance` is used. Remember it checks method names and not signatures.

## Generics

- Use PEP 695 syntax (`def first[T](xs: Sequence[T]) -> T`) only when the Python floor allows it. Otherwise `TypeVar`.
- Prefer `Sequence`, `Mapping` and `Iterable` in parameters and concrete types in returns.
- A `TypeVar` that appears once in a signature is usually `Any` in disguise.

## Boundaries that need types

Public functions of a library, HTTP handlers, queue task arguments, config loading, database rows and anything read from a file.
Private helpers may stay inferred.
Task arguments deserve special care: a queue serialises them, so a typed signature that accepts an object the serialiser cannot carry fails at runtime.

## Reading checker output

Fix the first error in a file first.
Later errors are often caused by it.
An error code in a `type: ignore[code]` comment plus a reason is acceptable.
A bare `# type: ignore` is a finding.

## Stubs and py.typed

A library that ships types includes a `py.typed` marker file in the package.
Without it, users' checkers treat the package as untyped.
Check that the wheel contains the marker: `unzip -l dist/*.whl | grep py.typed`.
