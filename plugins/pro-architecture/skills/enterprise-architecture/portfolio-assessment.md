# Portfolio assessment

Turn the matrix into decisions about each system.

## Duplication

Two systems duplicate each other when they are system of record for the same capability for overlapping customers or users.
Overlap in technology alone is not duplication.
For each duplicate set record: capabilities shared, differences that are real (regulation, region, scale) and differences that are historic.

## Dispositions

Use one of these per system, with the reason and the evidence.

- Retain: fit and healthy, change nothing.
- Invest: the preferred survivor or a strategic system, fund it.
- Migrate: move its users or data to another system, then retire.
- Retire: switch off, with criteria.
- Tolerate: poor fit but low cost to keep, revisit on a date.

These follow the common TIME and invest/migrate/retire models.
Fit and health are scored from stated evidence, never from taste.

## Risk signals

Each signal needs a source.

| Signal | Where to look |
|---|---|
| Unsupported runtime or framework | dependency manifests, base images, CI images |
| Single owner or no owner | CODEOWNERS, commit authors in the last 12 months |
| No tests or no CI | test folders, CI config |
| No deploy path or manual deploys | infra files, runbooks |
| Unreviewed secrets or shared credentials | only report that a scan was not in scope; use `security-architect` for analysis |
| Undocumented integrations | outbound calls, queues and schedulers with no doc |
| Data with no owner | tables or buckets nobody claims |

Count signals but do not turn them into a score that hides the evidence.
Report the signal and its path.

## Standards and exceptions

List the standards the person supplied (language, hosting, identity, data classification).
For each system record: compliant, exception with an owner and an expiry date, or UNKNOWN.
Do not state a compliance conclusion about a law or regulation.
Mark it as a question for the compliance owner.

## Portfolio table

| System | Capabilities | Disposition | Reason | Top risks (with path) | Owner | Confidence |
|---|---|---|---|---|---|---|

Confidence is high, medium or low and says how much of the row came from files.
