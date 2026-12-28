# Sources

Checked 2026-12-28 against the live pages (HTTP status and page title).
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
| Amazon RDS, Backups and Multi-AZ | https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html; https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html | Backup retention, Multi-AZ (checked 2026-12-28) |
| MySQL, Binary log point-in-time recovery | https://dev.mysql.com/doc/refman/8.0/en/point-in-time-recovery-binlog.html | Binary log recovery (checked 2026-12-28) |
| Oracle, Unified Auditing | https://docs.oracle.com/en/database/oracle/oracle-database/ | Audit policies (unverified: link not found 2026-12-28) |
| Google SRE Workbook, Disaster recovery testing | https://sre.google/workbook/incident-response/ | Drill discipline (checked 2026-12-28; the workbook has no standalone DR testing chapter, drills are covered in this chapter) |

RPO and RTO values are never taken from any source: only the owner states them.
