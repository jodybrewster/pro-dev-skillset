---
name: python-skills-bridge
description: Bridge to the community Python agent skills in wshobson/agents (python-development plugin) - typing with generics and Protocols, uv project workflow, pytest patterns and TDD, background jobs, retries and resilience, asyncio patterns, profiling and structured logging or tracing. Use when a Python task wants the upstream long-form guidance beyond pro-python's own skills. This is a BRIDGE (not vendored); the skills install via the /pro-core:pro-dev command. For typing and packaging decisions use python-typing-and-packaging; for FastAPI, Django or SQLAlchemy use python-web-services; for workers and pytest use python-workers-and-operations.
---

# python-skills-bridge

This is a bridge, not a vendored skill.
The engine is eight skills from the `python-development` plugin of wshobson/agents (MIT), pinned to one commit and installed with the [`npx skills add`](https://github.com/vercel-labs/skills) CLI.
They are deliberately not copied into this marketplace.

## When to route here

Route to an upstream skill (install name in `code`) when the ask is:

- Generics, Protocols, type narrowing or mypy and pyright configuration walkthroughs -> `python-type-safety`.
- A uv workflow for a new project, scripts or CI -> `uv-package-manager`.
- pytest fixtures, mocking and a test-driven loop -> `python-testing-patterns`.
- Celery or other background job patterns -> `python-background-jobs`.
- Retries, exponential backoff, timeouts and fault-tolerant decorators -> `python-resilience`.
- asyncio patterns and concurrency primitives -> `async-python-patterns`.
- cProfile, memory profilers and optimisation tactics -> `python-performance-optimization`.
- Structured logging, metrics and tracing -> `python-observability`.

Stay in pro-python's own skills when the task is a review of a change, a decision about a boundary or a failure mode.
Those skills ask what the repository shows first.
The upstream skills are general guidance and do not read the repository.

## Skill catalog (install names)

| Install name | Use it for |
| --- | --- |
| `python-type-safety` | Type hints, generics, Protocols, narrowing, strict checking |
| `uv-package-manager` | uv for dependencies, environments and project workflow |
| `python-testing-patterns` | pytest, fixtures, mocking, TDD |
| `python-background-jobs` | Task queues and job patterns |
| `python-resilience` | Retries, backoff, timeouts |
| `async-python-patterns` | asyncio patterns |
| `python-performance-optimization` | Profiling and optimisation |
| `python-observability` | Logging, metrics, tracing |

Source: [wshobson/agents](https://github.com/wshobson/agents/tree/6bd882757248cbe78282d8625b61fec169bf3045/plugins/python-development), commit `6bd882757248cbe78282d8625b61fec169bf3045`, MIT.
The other eight skills in that plugin are not installed.
`python-packaging` is left out because its guidance starts from `setup.py`; use `python-typing-and-packaging` for `pyproject.toml` and uv.

The upstream content is pinned and may lag current tools.
Where it disagrees with the official documentation of Python, uv, Celery, FastAPI or SQLAlchemy, the documentation wins.
Upstream sample code is illustrative.
Read it against the repository before copying it.

## How to use the bridge

1. Check whether the skill is installed.
   Upstream skills land in `.claude/skills/<install-name>/SKILL.md` (project scope) or the same path under the user's skills folder (user scope).
   - If present: load that `SKILL.md` and follow it.
   - If absent: tell the person this is a bridge and the skill is not installed, tell them to run `/pro-core:pro-dev install` (or `/pro-python:install`), then stop.
     Never install it yourself.
2. Defer to the upstream skill for the long-form guidance.
   Do not reimplement its steps here.
3. Apply the repository checks from pro-python's own skills on top: idempotency of retried work, blocking calls in async code and untyped boundaries.
   The upstream skills do not carry them.

## Keeping the skills installed and current

Use the `/pro-core:pro-dev` command (in pro-core):

- `/pro-core:pro-dev check` - report which install names are present and where.
- `/pro-core:pro-dev install` - install them.
- `/pro-core:pro-dev update` - re-run the install. The pinned commit lives in pro-core's engine registry, so it moves only in a reviewed pro-core release and a new upstream revision is read first.

---

_Bridge to [wshobson/agents](https://github.com/wshobson/agents). No upstream content is vendored here; this file is an original pointer and router. Install and license terms are governed by the upstream repo._
