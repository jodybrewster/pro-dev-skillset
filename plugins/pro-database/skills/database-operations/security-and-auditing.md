# Database security and auditing

Return to [SKILL.md](SKILL.md) for the rules.
[review-checklist.md](review-checklist.md) has the whole-review lines.
This file goes deeper on access, encryption and audit.
Application-level injection, authentication and threat modelling belong to `security-architect` in `pro-security`.

## Least privilege

Evidence to gather: the list of roles and logins, who and what uses each, grants on objects, default privileges, membership of admin roles, connection strings in deployment config (names only, never values) and how credentials are issued and rotated.

Design rules:

- One identity per service and per person.
  A shared admin login has no audit value.
- Separate roles by function: owner (runs migrations, owns objects), application (DML on what it needs), read-only reporting, backup, monitoring and break-glass.
  The application role does not own tables and cannot run DDL.
- Grant to roles and put principals in roles.
- Revoke the defaults: PostgreSQL gives `PUBLIC` the `CONNECT` and `TEMP` privileges on a database and, before version 15, `CREATE` on the `public` schema.
  SQL Server grants guest and public permissions that deserve review.
  Oracle has many default accounts.
- Prefer identity federation (managed identity, IAM database authentication, Kerberos or Entra ID) over static passwords.
  Where passwords remain, they come from a secrets manager and rotate with a tested procedure.
- Network: private endpoints or a restricted subnet, no public listener, TLS required, allow lists for admin access.
- Column and row scope: views, column grants, dynamic data masking (a convenience, not a security boundary), row-level security ([tenant-isolation-in-depth.md](../database-design/tenant-isolation-in-depth.md)).
- `SECURITY DEFINER` or `EXECUTE AS OWNER` routines run with their owner's rights: list them and review their inputs and `search_path`.
- Superuser-class access (`postgres`, `sa`, `SYS`, `root`, `db_owner`) is rare, time-bound and logged.
- Extensions and features that reach the OS (`xp_cmdshell`, `COPY ... PROGRAM`, `UTL_FILE`, `LOAD DATA LOCAL`) are off unless a named need exists.

Queries that find problems (read-only, run by a person):

- PostgreSQL: `pg_roles`, `information_schema.role_table_grants`, `pg_default_acl`, `pg_auth_members`.
- SQL Server: `sys.database_principals`, `sys.database_permissions`, `sys.database_role_members`, orphaned users.
- MySQL: `mysql.user`, `SHOW GRANTS`, accounts with `%` hosts.
- Oracle: `DBA_ROLE_PRIVS`, `DBA_SYS_PRIVS`, `DBA_USERS` for default and expired accounts.

## Encryption

| Layer | Protects against | Notes |
| --- | --- | --- |
| In transit (TLS) | Network interception | Require it server-side, verify certificates client-side (`verify-full` style), not only "encrypt on" |
| At rest, storage or transparent (TDE, disk or service encryption) | Lost disks, stolen backups files | Does not hide data from anyone who can query. Know who holds the keys |
| Backups | Stolen backup media | Encrypt with a key stored apart from the backup and test restore with that key |
| Column or application-level (Always Encrypted, client-side field encryption) | A compromised DBA or server | Limits querying (equality only or none), key management is the real work |
| Keys | All of the above | Key store with access control and rotation, a recovery plan, an owner. A lost key is lost data |

Ask: who can read the keys, is rotation tested and what is the restore path if the key service is unavailable.
Do not name a compliance conclusion from encryption alone: that is for the owner and software-counsel.

## Auditing

Decide what must be answerable: who read or changed what, when, from where, including privileged users.
Tie the list to a stated requirement from the owner and do not invent the requirement.

| Engine | Mechanism |
| --- | --- |
| PostgreSQL | `pgaudit` for statement and object audit, `log_connections`, `log_disconnections`, `log_statement` for DDL |
| SQL Server and Azure SQL | SQL Server Audit with server and database audit specifications, to storage or a log service |
| MySQL | Audit plugin from the distribution in use, general log only briefly |
| Oracle | Unified Auditing policies |
| Cosmos DB, MongoDB, DynamoDB | Diagnostic or control-plane logs, data-plane audit where the service offers it: check current documentation |

Rules:

- Audit records go where the audited administrators cannot edit or delete them.
- Log volume is a design problem: audit privileged access, DDL, permission changes, failed logins and access to named sensitive tables, not every `SELECT`.
- Parameters in logs may contain personal data: decide masking and retention.
- Someone reads the records and alerts exist for the high-risk events (new admin grant, login from a new network, bulk read of a sensitive table).
- Row-level change history (temporal tables, triggers into an audit table, change data capture) is a separate need from access audit.

## Review findings to expect

| Finding | Typical severity |
| --- | --- |
| Application connects as an owner or superuser | Blocker |
| Shared credentials with no rotation | Major |
| No TLS verification | Major |
| Backup encryption key stored beside the backup | Major |
| No audit of privileged access | Major, or Blocker where a stated requirement demands it |
| Dynamic masking presented as access control | Major |
| Default privileges left on `PUBLIC` | Minor to Major |

## Failure modes

- Reporting encryption at rest as protection against a database user.
- Auditing everything and reading nothing.
- Claiming a compliance regime is satisfied.
- Revoking a grant on a production system instead of drafting the change for the owner.
