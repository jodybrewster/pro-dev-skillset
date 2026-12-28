# Ownership, access, lineage and retention

Return to [SKILL.md](SKILL.md) for the rules.
Legal questions go to software-counsel by name.
This file covers the technical side only.

## Ownership

Every table, collection or container needs:

- One owning team and a contact.
  A service is not an owner, a team is.
- One writer where possible.
  Several services writing to the same table is a coupling finding for pro-architecture.
- A statement of what the data is, in a sentence.
- A retention rule.

Keep this in a data catalogue, a file in the repository next to the schema or the table comment.
Check it in review when a table is added.
A table with no owner is a finding.
Do not delete it for that reason.

## Lineage

Lineage answers "where did this data come from and where does it go".
Record for each dataset:

- Sources: which service or job writes it and from what input.
- Consumers: which services, reports, exports and copies read it.
- Copies: caches, search indexes, replicas, warehouse loads and backups.
  Each copy is a place a deletion has to reach.
- Transformations that change meaning.

Find consumers from grants, query logs and code search, not from memory.
A column no one reads is a candidate to drop through the contract step in [../database-engineering/safe-migrations.md](../database-engineering/safe-migrations.md).

## Access control

- Separate identities for the application, migrations, humans and automation.
- The application identity gets only the rights its queries need, typically data read and write on its own schema and no DDL.
- Migrations run under a separate identity, ideally only during deploy.
- Humans get time-limited access through the identity provider rather than shared passwords.
- No shared admin account.
- Review grants on a schedule and remove unused ones.
- Use managed identity or short-lived tokens where the platform offers it and keep secrets out of connection strings in source.
- Audit logging on for logins, permission changes and access to sensitive tables.
- Row-level security or tenant filters belong with the model.
  See `database-design` for tenant isolation and `pro-security` for threat modelling.

## Retention and deletion

For each dataset write down:

| Question | Answer to record |
| --- | --- |
| How long is it kept in the live store | Period and the reason |
| What happens at the end | Delete, anonymise or archive |
| Where does the archive live and who can read it | Location and access |
| How is deletion done | Job, TTL or partition drop |
| How is deletion verified | A check that rows older than the period are gone |
| Where else does the data live | Replicas, backups, caches, search indexes, exports |

Technical notes:

- Partitioning by time lets you drop old data cheaply.
  Mass `DELETE` is slow, bloats logs and can lock.
- Cosmos DB supports time to live on containers and items.
  Check current documentation for details.
- Backups keep deleted data until they expire.
  State the backup retention next to the deletion promise.
- A deletion request that must reach copies needs a list of copies.
  Lineage supplies it.
- Soft delete keeps data around and counts as retained data.

## Legal hold awareness

A legal hold suspends deletion for named data.
This skill does not decide whether a hold applies or what it covers.
Hand that question to software-counsel.
From the technical side:

- Know how to pause a deletion job and a TTL for a named dataset and who may do it.
- Know that backups and copies may fall under the same hold.
- Record the pause and the release so the job resumes afterward.

## Review output for this area

A table of datasets with owner, retention rule, copies and last review date.
List the gaps: no owner, no rule, a copy outside the rule, a deletion job with no verification.
