# Assurance controls: secrets, data, dependencies, defaults and cloud

Depth for the matching rows of [checklist.md](./checklist.md).
Each section says what to ask, what good evidence looks like and how to check a fix safely.

## Secrets

- Ask where each secret is created, stored, read and rotated and who can read it. A secret with no rotation path is a gap.
- Look for keys in code, config, fixtures, images, client bundles and URLs. Placeholder values and test fixtures are not findings unless the same value is used in non-test code.
- A secret that was committed stays exposed after removal. Recommend revoke first and scrub second. The owner does the revoking.
- Safe check: a pattern scan of the diff for key formats (prefix and length) without calling any provider. Never test a found key.

## Data minimisation and logging

- For each field a plan collects ask what decision needs it and when it is deleted. A field with no purpose is cut or made optional. A field with no retention rule gets one proposed.
- Logs: what is written on a request, an error and an auth event. Secrets, full tokens and whole request or user objects do not belong in a log line. Auth events, authorization denials and admin actions do.
- Logs are a data store: who can read them and how long they live.
- Say plainly when a question is about a legal duty (a retention period set by a regulator, a consent rule, a transfer). That is counsel's call and is handed to the `software-counsel` skill in `pro-legal` (`/pro-legal:legal-review`). This plugin flags the engineering gap and does not give a compliance opinion.
- Safe check: a test that logs a request containing a fake secret and asserts it does not appear in the captured output.

## Dependency decisions

The audit scans what exists (phase 2).
A plan or diff also decides what to add.

- Is the dependency needed or does the platform already do it? Fewer is safer.
- Who maintains it, when was the last release, how many maintainers, is there an open advisory?
- Does it run code at install time? Production dependencies with install scripts deserve a named reason.
- Pin the version and track the lockfile in an application repo.
- Safe check: the package manager's own audit and a listing of install scripts, run on the lockfile.

## Secure defaults

- A missing setting should land on the safe side: deny when no rule matches, closed when a flag is absent, private when no visibility is set.
- A zero value that is the unsafe one (empty allowlist meaning allow all, empty secret meaning no check) is a defect in the API shape. Prefer a design that cannot be misused: a required argument, a distinct type or a failure at start-up.
- Fail-closed when the auth, policy or rate-limit service is unreachable, unless the plan says why open is acceptable and who accepted it.
- Safe check: a test with the setting absent and a test with the dependency down, asserting the safe outcome.

## Cloud and infrastructure as code

Review the text of the configuration.
Deep platform posture (network design, landing zones, drift) belongs to the `infrastructure-and-delivery` skill in `pro-platform` and to `pro-azure`.

- Storage: public access blocks on, no public ACL, no anonymous container access, encryption at rest, versioning or soft delete for data that matters. A bucket that holds customer data and is public is a finding even if the object names are hard to guess.
- Identity: no wildcard action or resource without a documented constraint, no long-lived keys where federation exists.
- Network: no database or admin port open to the internet, no `0.0.0.0/0` on management ports.
- Logging and audit trail on and protected from the roles it records.
- Compare siblings. A private audit bucket next to a public export bucket tells you the pattern was known and one resource drifted.
- Safe check: a plan-only run of the infrastructure tool or a static policy check over the files. Never apply the change or probe the live resource.

## Sources

Ideas paraphrased from the OWASP Secrets Management, Logging, Software Supply Chain Security, Vulnerable Dependency Management and Infrastructure as Code Security cheat sheets (CC BY-SA 4.0).
Nothing is copied.
