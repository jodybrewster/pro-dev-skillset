---
name: python-typing-and-packaging
description: Use for Python typing, packaging and tooling decisions - "make mypy strict", "pyright errors", "Protocol or ABC", "TypedDict or dataclass or Pydantic model", "Any is leaking", "set up pyproject.toml", "move to uv", "no lock file", "src layout", "dependency groups", "which Python versions to support", "configure ruff". Reads the repository's pyproject, lock file and type-checker config first and returns ordered fixes with a check for each. Not for FastAPI, Django or SQLAlchemy design (python-web-services), not for workers, pytest or profiling (python-workers-and-operations) and not for a dependency vulnerability audit (pro-security).
---

# Python typing and packaging

## Overview

This skill decides how a Python codebase is typed, packaged and checked.
It starts from what the repository already declares: `pyproject.toml`, the lock file, the checker config and the CI commands.
It returns a short ordered list of changes.
Each change names the file to edit and the command that proves it.

## When to use

- A type checker is being introduced, tightened or has too many `Any` leaks.
- A choice is open between `Protocol`, ABC, `TypedDict`, `dataclass`, `NamedTuple` or a Pydantic model.
- A project has `requirements.txt` only, no lock file, a `setup.py` or mixed tooling.
- Python version support, dependency groups or a src layout is being decided.
- A lint and format setup needs one source of truth (ruff).

## When to stay quiet

- A one-line question such as "what is a list comprehension" needs a direct answer and none of this.
- A change in another language or a CSS or copy change is out of scope.
- A single `# type: ignore` question is answered in a sentence: fix the cause or add the error code and a reason.
- FastAPI, Django and SQLAlchemy design belongs to `python-web-services`.
  Task queues, pytest and profiling belong to `python-workers-and-operations`.

## Evidence collection

Read before asking.
At most four questions and only for what the files cannot show.

1. `pyproject.toml`: `requires-python`, build backend, dependency tables, `[tool.*]` sections.
2. The lock file or its absence: `uv.lock`, `poetry.lock`, `requirements*.txt` with or without hashes, `Pipfile.lock`.
3. Checker config: `[tool.mypy]`, `[tool.pyright]`, `mypy.ini`, `pyrightconfig.json`, `py.typed`.
4. CI and pre-commit: which commands run, which Python versions, whether the lock is checked.
5. Counts: `rg -c "Any\b"`, `rg -c "type: ignore"` and `rg -c "def .*\) *:"` against untyped signatures give a first picture.
6. Questions, only when needed: is this an application or a library, which Python versions must it run on and who installs it.

## Decision criteria

Application or library changes most answers.
An application pins everything and ships a lock file.
A library declares ranges and tests the edges of them.

| Question | Default | Change it when |
| --- | --- | --- |
| Checker strictness | Strict on new and boundary modules, ratchet the rest | Legacy code makes strict unusable at once: per-module overrides, never a global off |
| Boundary data shape | Pydantic model for untrusted input, `dataclass` or `TypedDict` inside | A hot path where validation cost shows up in a profile |
| Interface | `Protocol` for what a caller needs, ABC when subclasses share behaviour | A runtime `isinstance` check is needed: `runtime_checkable` or an ABC |
| Environments | One tool owns the lock file and the venv (uv) | The team already runs another tool well and the lock is committed |
| Lock file | Committed for applications | A library commits one for its own CI only and still publishes ranges |
| Python floor | Oldest version still receiving security fixes at the time of writing, checked on the official release page | A deployment target pins an older runtime |
| Lint and format | ruff for both, configured in `pyproject.toml` | A formatter already in use is accepted by the team |

Typing details are in [typing.md](typing.md).
Packaging, uv and the lock file are in [packaging-and-uv.md](packaging-and-uv.md).
For a large codebase read [typing-at-scale.md](typing-at-scale.md) (baselines, ratchets, checker choice).
For locking, hashes, publishing and "works on my machine" read [dependencies-and-supply-chain.md](dependencies-and-supply-chain.md).
Dated facts and links are in [sources.md](sources.md).

## Worked example

A fictional service, `harbourlight-billing`, has `requirements.txt` with unpinned names, no lock file and `mypy` with `ignore_missing_imports = true` set globally.

1. Evidence: `requires-python` is missing, 41 `type: ignore` comments and an `Any` return on `load_settings()`.
2. Change one: move dependencies into `pyproject.toml` with `requires-python`, create `uv.lock` and make CI run `uv sync --locked`.
   Proof: delete the venv, run the CI command and see the same versions install.
3. Change two: enable `strict = true` for `billing/api/` and `billing/domain/` through `[[tool.mypy.overrides]]`.
   Proof: `mypy billing/api billing/domain` exits 0 and a deliberately wrong return type exits 1.
4. Change three: replace the `Any` return of `load_settings()` with a `Settings` model.
   Proof: the checker flags a misspelt attribute use.
5. Ratchet: record the current `type: ignore` count in CI and fail on an increase.

## Difficult case

A library supports four Python versions and must pass strict typing for users on each.
The checker runs on one version, so syntax and stdlib differences hide.
Run the checker with `--python-version` for the floor and the ceiling. Keep `from __future__ import annotations` only where the floor needs it.
Pydantic and other runtime annotation readers break on postponed annotations in some cases, so test a model on the floor version before adding the import.

## Failure modes

- A global `ignore_missing_imports` that hides every untyped dependency.
- `Any` at a boundary that the rest of the code trusts: the checker passes and runtime fails.
- A `dict[str, Any]` that stands for a record with a fixed shape.
- A lock file that exists but CI installs from `requirements.txt` anyway.
- `requires-python` wider than the versions CI tests.
- Two tools that both edit the same environment.
- Typing a hot loop with a Pydantic model and calling validation overhead a mystery.

## Verification

- The checker command from CI exits 0 on the changed files and fails on a planted error.
- A fresh clone installs with the documented command and the import check passes.
- The lock file has no diff after `uv lock` run again.
- The `Any` and `type: ignore` counts did not rise.

## Output

Evidence summary of up to eight lines, then a numbered list of changes.
Each change has the file, the edit, the reason and the proof command.
Unknowns come last with who can answer them.
