# Graph modelling

Graph databases earn their place when the questions are about relationships and paths, not about rows.

## When graph wins

| Signal | Why |
| --- | --- |
| Variable-depth traversal ("friends of friends of friends") | each hop is an index-free pointer follow, instead of a join |
| Shortest path or reachability | built-in algorithms |
| Pattern matching across many relationship types | the query language describes the shape directly |
| Relationships carry data and change often | edges are first-class |
| Recommendation, fraud rings, dependency or lineage analysis | the core question is a connected structure |

Check the data and the question, not the word "network".
Many models that look like graphs are trees of fixed small depth.

## When relational suffices

A manager hierarchy with queries up to a few levels deep, over data already in PostgreSQL, needs no second store.

```sql
CREATE INDEX employees_manager_idx ON employees (manager_id);

WITH RECURSIVE reports AS (
  SELECT employee_id, manager_id, 1 AS depth
  FROM employees WHERE manager_id = $1
  UNION ALL
  SELECT e.employee_id, e.manager_id, r.depth + 1
  FROM employees e JOIN reports r ON e.manager_id = r.employee_id
  WHERE r.depth < 3
)
SELECT employee_id, depth FROM reports;
```

SQL Server and MySQL 8 support recursive CTEs too (SQL Server omits the `RECURSIVE` keyword).
Add a depth guard or cycle check so bad data cannot loop.
For deep or read-heavy trees, a closure table or a `ltree` path column (PostgreSQL) gives indexed subtree reads.

## Criteria that flip the choice

Move to a graph store when two or more of these hold:

- Path or pattern queries are a core product feature, not one report.
- Depth is unbounded or large and many relationship types are traversed together.
- A measured recursive query, after indexing, misses its stated latency target.
- Shortest-path or graph algorithms are required.
- The team can operate a second store and its sync from the system of record.

Without a measurement the default is to stay relational.
Never quote a speed-up factor without a test on the person's own data.

## Neo4j example

Fictional model: people, teams and projects.

```cypher
CREATE CONSTRAINT person_id IF NOT EXISTS
FOR (p:Person) REQUIRE p.id IS UNIQUE;

MATCH (m:Person {id: $id})<-[:REPORTS_TO*1..3]-(r:Person)
RETURN r.id, length(shortestPath((r)-[:REPORTS_TO*]->(m))) AS depth;

MATCH (a:Person {id: $a}), (b:Person {id: $b})
MATCH p = shortestPath((a)-[:WORKED_WITH*..6]-(b))
RETURN p;
```

Model rules:

- Nodes are things with identity, relationships are verbs.
- Give relationships a direction and a type; avoid one generic `RELATED_TO`.
- Put a property on a relationship only when it describes the connection (since, weight).
- Avoid super nodes with millions of edges; split them by type or time bucket.
- Index the properties used to find start nodes.

## Cost of adding a graph store

| Cost | Detail |
| --- | --- |
| Sync | a pipeline or dual write from the system of record, with a lag and a repair path |
| Ownership | one store is the source of truth, the graph is derived or owns only relationships |
| Operations | backup, upgrade, access control and monitoring for a second engine |
| Skills | a second query language for the team |

Record the decision with `/pro-ai-sdlc:adr` (or `/pro-ai-sdlc-egm:adr`) when one of those is installed, otherwise as a decision section in the output.
