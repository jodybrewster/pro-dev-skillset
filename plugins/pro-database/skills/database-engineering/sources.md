# Sources

Checked 2026-12-28 against the live pages (HTTP status and page title).
Figures and version numbers in the reference files are marked "check current documentation" and must be confirmed before use.
Items marked UNVERIFIED are statements written from general knowledge that the next editor should confirm against the page named.

| Source | URL | Used for |
| --- | --- | --- |
| PostgreSQL, Using EXPLAIN | https://www.postgresql.org/docs/current/using-explain.html | Actual time per loop, buffers, estimates |
| PostgreSQL, Extended statistics | https://www.postgresql.org/docs/current/planner-stats.html | CREATE STATISTICS dependencies and ndistinct |
| PostgreSQL, Explicit locking | https://www.postgresql.org/docs/current/explicit-locking.html | Lock modes, deadlocks |
| PostgreSQL, ALTER TABLE | https://www.postgresql.org/docs/current/sql-altertable.html | NOT VALID, VALIDATE CONSTRAINT, lock levels |
| PostgreSQL, CREATE INDEX | https://www.postgresql.org/docs/current/sql-createindex.html | CONCURRENTLY and invalid indexes |
| SQL Server, Query Store | https://learn.microsoft.com/sql/relational-databases/performance/monitoring-performance-by-using-the-query-store | Plan history, forcing, regressions |
| SQL Server, Parameter sensitive plan optimization | https://learn.microsoft.com/sql/relational-databases/performance/parameter-sensitive-plan-optimization | Compatibility level 160 behaviour |
| SQL Server, Statistics | https://learn.microsoft.com/sql/relational-databases/statistics/statistics | Auto-update thresholds, histogram steps (UNVERIFIED threshold details) |
| SQL Server, Deadlocks guide | https://learn.microsoft.com/sql/relational-databases/sql-server-deadlocks-guide | Deadlock graph reading |
| SQL Server, Showplan schema | https://schemas.microsoft.com/sqlserver/2004/07/showplan | Element names in the XML excerpt |
| MySQL, EXPLAIN | https://dev.mysql.com/doc/refman/8.0/en/explain.html | EXPLAIN ANALYZE (checked 2026-12-28) |
| MySQL, Online DDL | https://dev.mysql.com/doc/refman/8.0/en/innodb-online-ddl-operations.html | INSTANT, INPLACE support matrix (checked 2026-12-28) |
| Oracle, DBMS_XPLAN | https://docs.oracle.com/en/database/oracle/oracle-database/19/arpls/DBMS_XPLAN.html | DISPLAY_CURSOR ALLSTATS LAST (checked 2026-12-28) |
| Use The Index, Luke | https://use-the-index-luke.com/ | Index design principles |
| Markus Winand, SQL Performance Explained | book | Index and plan reasoning |

Not verified: Oracle foreign key locking details by version, SQL Server NOT NULL add behaviour by edition, MySQL INSTANT operation list by release.
