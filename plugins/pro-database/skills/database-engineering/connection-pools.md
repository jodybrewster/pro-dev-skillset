# Connection pools

Return to [SKILL.md](SKILL.md) for the rules.

## Why a pool exists

Opening a connection costs a network round trip, a handshake and server memory or a server process.
A pool reuses connections.
A pool that is too large moves the queue from the application into the database, where it does more harm.

## Sizing

Work from the database outward.

1. Find the server connection limit for the plan or instance size.
   Check current documentation, because it depends on engine, tier and settings.
2. Subtract connections reserved for admin, monitoring, migrations and replicas.
3. Divide the rest by the maximum instance count the application can scale to, including surge and deploy overlap.
4. That quotient is the ceiling for max pool size per instance.

A smaller number is usually better.
A database can only run as many queries at once as it has cores and disks to serve.
Extra connections queue inside the database and raise latency for all.
Start small, load test and raise the size only while throughput rises and latency holds.
Treat any figure here as an assumption until the load test confirms it.

Little's law gives a first estimate: concurrent connections needed is the request rate times the time each request holds a connection.
Shorten the hold time before enlarging the pool.
Never hold a connection across a remote call or a user wait.

## Settings to check

- ADO.NET and SQL Server: `Max Pool Size`, `Min Pool Size`, `Connection Timeout`, `Connection Lifetime`.
  The default maximum is a per-process, per-connection-string limit.
  Different connection strings make different pools.
- Npgsql: `Maximum Pool Size`, `Minimum Pool Size`, `Connection Idle Lifetime`, `Timeout`.
  Each connection string gets its own pool.
- Node and Java pools: max, idle timeout, acquire timeout and max lifetime.
- Set a lifetime shorter than any network device idle timeout so dead connections are retired before use.
- Set an acquire timeout so pool exhaustion fails fast with a clear error instead of hanging.

## External poolers

PgBouncer in transaction mode lets many clients share few server connections.
The caveats come from sharing a server connection between transactions:

- Session state does not persist: session-level `SET`, advisory locks, `LISTEN`, temporary tables and session-level prepared statements can break.
- Prepared statements need a pooler and driver that support protocol-level prepared statements in transaction mode: check the current PgBouncer documentation and the driver notes.
- Never carry a tenant or user id in a session-level `SET` for row-level security: set it per transaction with `SET LOCAL` or `set_config(..., true)`.
- Use session mode for a workload that needs session state, or keep that workload off the pooler.
- Run migrations over a direct connection, not through the pooler.

Azure SQL and Azure Database for PostgreSQL offer built-in or add-on pooling in some tiers.
Check current documentation for what the hosting plan includes.

## Serverless and connection storms

Each function instance holds its own pool, so scale-out multiplies connections.
A traffic burst can open hundreds of connections at once and exhaust the limit.

- Set pool max to a very small number per instance, often one.
- Put a pooler or a proxy between functions and the database.
- Cap function concurrency to match what the database can serve.
- Prefer a data API or an HTTP-based driver for short-lived callers when the engine offers one.
- Reuse the client across invocations by creating it outside the handler.

## Symptoms and causes

| Symptom | Likely cause |
| --- | --- |
| Timeout waiting for a connection from the pool | Leaked connection, slow query holding connections, pool too small for the hold time |
| "Too many connections" from the server | Instances times pool size exceeds the limit |
| Errors after idle periods | Connections killed by a network device or the server |
| Latency rises as load rises while CPU stays low | Queueing on pool or on locks |

## Checks that can fail

- A startup check computes instances times max pool size and fails the deploy above the server limit.
- A load test at the maximum instance count shows no acquire timeouts.
- An alert on pool wait time and on server connection count.
