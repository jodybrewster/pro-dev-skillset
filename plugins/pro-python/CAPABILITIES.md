# pro-python capability map

The standard is a senior Python engineer: someone who owns packaging and dependency management, typing at scale, concurrency, performance, service design, the data stack boundary, tests and security for Python services and libraries.
This file maps that scope to what the plugin ships.
It is not loaded by any skill.
"Demonstrated" stays "not yet" until a live eval run is recorded; static checks and lexical routing do not count.

## Scope

A senior Python engineer is responsible for:

- how code is packaged, locked, installed and published;
- how types describe and protect the codebase;
- how concurrent work is structured and where it breaks;
- how services take input, authorise it, store data and fail;
- how background work survives retries, crashes and deploys;
- how slow or leaking code is diagnosed with evidence;
- how tests give confidence at a reasonable cost;
- where Python meets the numeric and data stack;
- how the service is run, logged and traced in production.

## Core responsibilities

1. Packaging and dependency management: `pyproject.toml`, lock files, environments, dependency groups, Python version policy.
2. Typing: checker strictness, boundary models, Protocols, runtime validation.
3. Service design: FastAPI and Django request paths, auth, sessions, queries, settings.
4. Background work: queues, retries, idempotency, shutdown.
5. Concurrency: asyncio, threads, processes, the GIL and free-threaded builds.
6. Performance and memory: profiling method and tools.
7. Testing: pytest, fixtures, clocks, property tests, test layering.
8. Security at the code level: input handling, authorisation, deserialisation, outbound requests, secrets.
9. Operation: process model, logging, tracing.

## Specialist disciplines

- Type system at scale: baselines, ratchets, stubs, `ParamSpec`, variance.
- Supply chain: hashes, trusted publishing, index confusion, advisory triage.
- Async correctness: cancellation, task ownership, fan-out bounds.
- ORM behaviour: N+1, session scope, migrations.
- Data stack boundaries: DataFrames in request paths, dtype and timezone traps, model loading per worker.
- Property-based and stateful testing.

## Advanced workflows

- Adopt strict typing in a large codebase without a flag day.
- Migrate from `requirements.txt` to a locked uv project and diff the resolved versions.
- Diagnose a stall from a stack dump and a throttling counter.
- Choose threads, processes or more replicas under a memory ceiling.
- Review a service for SSRF, mass assignment and object-level authorisation.
- Move notebook code into a service safely.

## Supporting tools

- Upstream: `wshobson/agents` python-development skills through `python-skills-bridge` (eight of sixteen installed).
- The read-only `python-reviewer` agent.
- `/pro-python:install` to install the pinned upstream skills.
- Hand-offs: `pro-security` for audits and threat models, `pro-database` for query and migration safety, `pro-architecture` for queue topology, `pro-platform` for deployment.

## Authoritative references

- Python documentation: the typing specification, asyncio, concurrent.futures, the free-threading HOWTO, PEP 703.
- mypy and pyright documentation, uv and pip documentation, PyPI trusted publishing.
- pytest and Hypothesis documentation.
- FastAPI, Django, SQLAlchemy and Pydantic documentation.
- OWASP cheat sheets (deserialisation, SSRF), the Django deployment checklist.
- Full list with URLs in each skill's `sources.md`.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| pyproject, uv, lock files, src layout | python-typing-and-packaging: packaging-and-uv.md | shipped | python-typing-and-packaging-fires, python-prod-import-failure-ask-fires | not yet |
| Dependency resolution, hashes, publishing, advisory triage | python-typing-and-packaging: dependencies-and-supply-chain.md | shipped | python-prod-import-failure-ask-fires | not yet |
| Typing basics, Protocols, boundary models | python-typing-and-packaging: typing.md | shipped | python-typing-and-packaging-fires | not yet |
| Typing at scale, baselines, ratchets, checker choice | python-typing-and-packaging: typing-at-scale.md | shipped | none | not yet |
| FastAPI service design | python-web-services: fastapi.md | shipped | python-web-services-fires | not yet |
| Django service design | python-web-services: django.md | shipped | none | not yet |
| SQLAlchemy sessions, N+1 | python-web-services: sqlalchemy.md | shipped | python-web-services-fires | not yet |
| Code-level security review (SSRF, deserialisation, authz) | python-web-services: service-security.md | shipped | python-webhook-ssrf-red-herring-fires | not yet |
| Queues, retries, idempotency, shutdown | python-workers-and-operations: workers-and-queues.md | shipped | python-workers-and-operations-fires | not yet |
| asyncio, threads, processes, GIL, free-threaded builds | python-workers-and-operations: concurrency-and-the-gil.md | shipped | python-async-stall-red-herring-fires, python-cpu-work-constraint-fires | not yet |
| Profiling and memory diagnosis | python-workers-and-operations: profiling-and-production.md | shipped | python-async-stall-red-herring-fires | not yet |
| pytest fixtures, clocks, async tests | python-workers-and-operations: testing-with-pytest.md | shipped | none | not yet |
| Property-based and stateful testing, test layering | python-workers-and-operations: property-based-and-test-strategy.md | shipped | none | not yet |
| Data and scientific stack boundaries | python-workers-and-operations: data-and-scientific-boundaries.md | shipped | none | not yet |
| Production process model, logging, OpenTelemetry in Python | python-workers-and-operations: profiling-and-production.md | shipped (thin on OpenTelemetry setup) | none | not yet |
| Long-form upstream guidance for eight topics | python-skills-bridge, upstream row python-development-skills | optional upstream | python-skills-bridge-fires | not yet |
| Upstream error handling, configuration, resource management, project structure, code style, design patterns, anti-patterns | wshobson python-development, not installed | optional upstream (not in the pinned row) | none | not yet |
| Packaging legacy `setup.py` projects | Left out on purpose | gap | none | not yet |
| Python extension modules (C, Rust, Cython) and wheel building | none | gap | none | not yet |
| Notebook, ML training and model evaluation | none | out of scope (data science) | none | not yet |
| Query tuning and migration safety | pro-database | out of scope | python-database-tuning-stays-quiet | not yet |
| Whole-repository security audit | pro-security | out of scope | python-webhook-ssrf-red-herring-fires (hand-off line) | not yet |
| Queue topology, sagas, outbox | pro-architecture | out of scope | none | not yet |
| Container, CI and deploy design | pro-platform | out of scope | none | not yet |

Counts: 15 shipped, 2 optional upstream, 2 gaps, 5 out of scope (counting rows).

## Ranked gap list

1. Django has no eval and no worked review of the ORM async boundary or a risky migration; closing it takes one scaffolded fixture and a case.
2. No eval exercises the typing-at-scale, testing and data-boundary references; each needs a fixture with a red herring (one case each).
3. OpenTelemetry setup for Python (auto instrumentation, context across Celery, sampling) is one paragraph; a reference file with a verified walkthrough needs the OpenTelemetry Python docs read in full.
4. Extension modules and wheel building have no home; add a reference under python-typing-and-packaging when a real project needs it.
5. Upstream skills for error handling, configuration and resource management are not in the pinned registry row; adding them is a reviewed row change in pro-core.
6. Live eval runs: none recorded, so every "demonstrated" cell is "not yet". A run on the new cases is the way to move them.
