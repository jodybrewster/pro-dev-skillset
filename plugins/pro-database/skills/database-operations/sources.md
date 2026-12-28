# Sources

Checked 2026-12-28 from general knowledge of these documents.
No page was fetched in this pass.
Service limits, backup intervals and recovery behaviour are marked "check current documentation".

| Source | URL | Used for |
| --- | --- | --- |
| PostgreSQL, Backup and restore | https://www.postgresql.org/docs/current/backup.html | Base backup, WAL archiving, PITR |
| PostgreSQL, High availability and replication | https://www.postgresql.org/docs/current/high-availability.html | Sync and async standbys |
| PostgreSQL, Database roles and privileges | https://www.postgresql.org/docs/current/user-manag.html | Least privilege, default PUBLIC privileges |
| pgaudit | https://github.com/pgaudit/pgaudit | Audit logging |
| SQL Server, Backup and restore | https://learn.microsoft.com/sql/relational-databases/backup-restore/back-up-and-restore-of-sql-server-databases | Recovery models, restore |
| SQL Server Audit | https://learn.microsoft.com/sql/relational-databases/security/auditing/sql-server-audit-database-engine | Audit specifications |
| Azure SQL, Business continuity | https://learn.microsoft.com/azure/azure-sql/database/business-continuity-high-availability-disaster-recover-hadr-overview | Geo-replication, failover groups |
| Amazon RDS, Backups and Multi-AZ | https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/ | Backup retention, Multi-AZ (UNVERIFIED exact page) |
| MySQL, Backup and recovery | https://dev.mysql.com/doc/refman/8.0/en/backup-and-recovery.html | Binary log recovery |
| Oracle, Unified Auditing | https://docs.oracle.com/en/database/oracle/oracle-database/ | Audit policies (UNVERIFIED exact page) |
| Google SRE Workbook, Disaster recovery testing | https://sre.google/workbook/ | Drill discipline (UNVERIFIED chapter) |

RPO and RTO values are never taken from any source: only the owner states them.
