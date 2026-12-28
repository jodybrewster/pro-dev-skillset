# Dependencies and supply chain

Detail for [SKILL.md](SKILL.md) and an extension of [packaging-and-uv.md](packaging-and-uv.md).
Tool options change.
Check the uv, pip and PyPI documentation for the installed versions (see [sources.md](sources.md)).
A whole-repository supply chain audit belongs to `pro-security`.

## Resolution and locking

- A lock file records the exact versions and hashes the resolver chose for every platform the project supports.
  Without it two installs a week apart can differ.
- Applications commit the lock and install with a command that fails if the lock is out of date with `pyproject.toml` (for uv, `uv sync --locked`; `--frozen` installs from the lock without checking it is current).
- Libraries declare ranges, test the lower and upper bounds in CI and may commit a lock for their own development only.
- Pick the resolution strategy deliberately: the default prefers the newest compatible release; a "lowest compatible" mode in CI proves the lower bounds are real.
- Multi-platform lock files must cover every platform you deploy to, including the Python version range.
  A lock made on macOS can fail on a Linux image when a wheel is missing.
- Upper-bound pins (`<2`) on a library move the resolution problem to every consumer.
  Use them only for a known break and say which.

## Dependency groups and extras

| Need | Use |
| --- | --- |
| Install-time options for consumers (`pkg[postgres]`) | Optional dependencies (extras) |
| Developer-only tools (test, lint, docs) | Dependency groups, not published |
| Separate heavy stacks (GPU, notebooks) | A group or a separate project so the service image does not carry them |

Production images install the runtime group only.
A test framework in a production image is attack surface and size.

## Reproducible and verifiable installs

- Install with hashes where the tool supports it: the install fails if a downloaded file differs from the recorded hash.
- Build wheels once in CI and install the same artifact everywhere (build once, promote).
- Pin the base image by digest and the Python build by exact version.
- Use a private index or a proxy cache for builds so a deleted upstream release does not break you.
- Dependency confusion: when mixing a private and a public index, restrict which index may serve which name.
  An unrestricted extra index lets a public package with the same name win on version.

## Vulnerability and licence hygiene

- Scan the lock file, not the declared ranges (`pip-audit` or an equivalent against the lock) on every PR and on a schedule, because advisories land after merge.
- Triage by reachability: a vulnerable function the code never calls is a ticket, a reachable one in a request path is a priority.
  State which you verified.
- An update bot opens PRs; its value depends on a test suite that makes merging them safe.
  Group low-risk updates and pin the risky ones with a reason.
- Licence check: record the licence of each runtime dependency in CI and fail on the ones the organisation has excluded.
  Which are excluded is the organisation's decision, not yours.

## Publishing safely

- Use trusted publishing (OIDC) from CI to the package index instead of a stored API token.
- Build in a clean environment from a tagged commit and attach provenance or attestations where the index supports them.
- Protect the release workflow: required reviewers on the environment, no manual upload path left open.
- Yank rather than delete a bad release and publish a fixed version.

## Diagnosing "works on my machine"

1. Compare lock hash or `pip freeze` output from both environments (a diff here usually explains it).
2. Compare Python minor versions and platform (wheel availability changes with both).
3. Check for an undeclared dependency that is present only because another package pulled it in.
4. Check for system libraries: a wheel built against a different libc or a missing shared library fails at import.
5. Look for editable installs and `PYTHONPATH` entries that shadow the installed package.

Red herring: "pip is broken".
A resolver error message names the conflicting requirements; read the chain before changing tools.

## Migrating from requirements.txt

1. Record what production runs now (`pip freeze` from the live image).
2. Create `pyproject.toml` with `requires-python` and direct dependencies only.
3. Generate the lock and diff its versions against step 1; every difference is a behaviour change to review.
4. Switch CI to the locked install, then the Dockerfile.
5. Delete `requirements.txt` only when nothing reads it, searched across the repository and the deployment scripts.

## What to ask when evidence is missing

- Application or library?
- Which platforms and Python versions are deployed?
- Which index serves private packages?
- Who is allowed to publish?

## Failure modes

- A lock file committed and CI installing from loose ranges.
- `pip install -U` in a Dockerfile.
- Tokens for publishing stored as long-lived secrets.
- Treating a scanner pass as proof of safety.
- Ignoring advisories because "it is a dev dependency" when the dev image is the build image.
