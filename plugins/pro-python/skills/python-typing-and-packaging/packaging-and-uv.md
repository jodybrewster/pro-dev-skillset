# Packaging, environments and lint

Detail for [SKILL.md](SKILL.md).
Tool behaviour here follows the uv and ruff documentation checked on 2026-12-28; see [sources.md](sources.md).
Check current documentation before relying on a flag.

## pyproject.toml

One file holds project metadata, dependencies and tool config.

```toml
[project]
name = "harbourlight-billing"
version = "0.4.0"
requires-python = ">=3.11"
dependencies = ["fastapi>=0.110", "sqlalchemy>=2.0,<2.1"]

[dependency-groups]
dev = ["pytest>=8", "mypy", "ruff"]

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"
```

Dependency groups are the standard place for development dependencies.
uv also reads the older `tool.uv.dev-dependencies` field, so a repository may carry either; do not keep both.
Optional extras (`[project.optional-dependencies]`) are for things users install, such as `pkg[postgres]`.

## Lock files

uv writes `uv.lock` next to `pyproject.toml`.
It is a universal file that records packages across platforms and Python versions.
Commit it for an application.

| Command | Use |
| --- | --- |
| `uv lock` | Resolve and write the lock file |
| `uv sync` | Install what the lock says into the project environment |
| `uv sync --locked` | Fail when the lock is out of date: use in CI |
| `uv add pkg` / `uv remove pkg` | Edit `pyproject.toml` and the lock together |
| `uv run cmd` | Run in the project environment |

`requirements.txt` with exact versions and hashes is a valid lock for a pip workflow.
A `requirements.txt` with bare names is not.
`uv export` can produce one for a platform that needs it.

## Layout

Use a src layout (`src/<package>/`) for a library.
It stops tests from importing the working directory by accident, so a missing file in the wheel shows up in tests.
An application may keep a flat layout when it never builds a wheel.
Tests live in `tests/` outside the package.

## Python version support

- Set `requires-python` to the floor you test.
- CI matrix: floor and ceiling at least.
- Do not claim a version you do not run.
- Check python.org for which versions still receive security fixes before choosing a floor.
- A deployment image fixes the runtime for an application; the floor then equals the image.

## Dependencies

- Application: lock everything, update on a schedule through a bot or a weekly job.
- Library: ranges with a lower bound you test (`uv sync --resolution lowest-direct` shows breakage).
- Avoid upper caps unless a known break exists.
- Drop packages that nothing imports: `rg "^import|^from"` against the dependency list.
- A git or URL dependency in a published package is a finding.

## Ruff

Ruff lints and formats from `pyproject.toml`.

```toml
[tool.ruff]
line-length = 100
target-version = "py311"

[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP", "S", "ASYNC", "RUF"]
```

`B` catches mutable default arguments and broad exception patterns.
`S` is the bandit-style security set.
`ASYNC` flags blocking calls in async functions.
Add rule families one at a time and fix or baseline each.
Run `ruff check` and `ruff format --check` in CI and in pre-commit with the same pinned version.

## Mixed tooling

When a repository has `setup.py`, `requirements.txt`, `Pipfile` and `pyproject.toml`, pick one source of truth and delete the rest in the same change.
Leave a note in the contributor docs with the three commands: install, test, lint.
