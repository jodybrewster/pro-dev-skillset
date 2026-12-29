# Sources

Checked 2026-12-28 against the live pages (HTTP status and page title).
Limits, prices and feature availability are marked "check current documentation" in the reference files.

| Source | URL | Used for |
| --- | --- | --- |
| PostgreSQL, Row security policies | https://www.postgresql.org/docs/current/ddl-rowsecurity.html | RLS, FORCE, BYPASSRLS, owners |
| SQL Server, Row-level security | https://learn.microsoft.com/sql/relational-databases/security/row-level-security | Security policy, SESSION_CONTEXT |
| Azure Cosmos DB, Partitioning | https://learn.microsoft.com/azure/cosmos-db/partitioning-overview | Partition keys, hierarchical keys |
| Amazon DynamoDB, Best practices | https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html | Key design, hot partitions, single table |
| MongoDB, Data modeling | https://www.mongodb.com/docs/manual/data-modeling/ | Embedding versus referencing |
| Neo4j, Graph data modeling | https://neo4j.com/docs/getting-started/data-modeling/ | Graph modelling |
| Redis, Eviction and persistence | https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/; https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/ | Persistence, eviction (checked 2026-12-28) |
| TimescaleDB, Hypertables | https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables | Chunking (checked 2026-12-28); continuous aggregates are not on this page |
| Martin Kleppmann, Designing Data-Intensive Applications | book | Consistency, replication, partitioning |

Not verified: numeric limits (item size, partition size, transaction size) and pricing models.
