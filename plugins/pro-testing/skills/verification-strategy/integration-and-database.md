# Integration and database isolation

Read when behavior depends on a real engine: a query, a transaction, a constraint, a migration, a queue or a cache.

## When an integration test earns its cost

Use one when the failure only appears with the real engine: a unique constraint, an isolation level, a locking behavior, a collation, a migration on existing rows, a serialization format.
Do not use one for a rule that is pure logic.
A fake that implements the interface proves the code calls the interface.
It does not prove the engine agrees.

## Isolation between tests

| Approach | Good for | Watch for |
|---|---|---|
| Transaction per test, rolled back at the end | Fast, simple, one connection | Code under test that opens its own connection or commits, DDL that implicitly commits on some engines, tests that need to see another transaction's view |
| Truncate the touched tables before each test | Code that commits | Order of truncation with foreign keys, sequences not reset, cost on large schemas |
| Schema or database per worker | Parallel test runs | Setup time, migrations run once per worker |
| Container per suite | An engine that matches production | Start-up time, so share it across tests and isolate inside it. Testcontainers is the common library. It needs a container runtime and counts as an optional project dependency |

Pick one default and write it down in the repo.
A mix of three styles in one suite is where order dependence starts.

## Deterministic data

- Build each test's data in the test through a builder with sensible defaults. Do not lean on a shared seed file that other tests also change.
- Fix the clock, the id generator and any random seed. Assert on values you set, not on values the database made up.
- Give every query that returns a list an explicit `ORDER BY` or sort in the assertion. Without one, row order is not defined.
- Use unique values per test (a counter or a test-scoped prefix) where a unique constraint exists.
- Keep data volume small. Cases that need volume, such as a plan change or a timeout, go in a separate, named performance test.

## Migrations

- Test forward on a copy of production-shaped data: nulls, long strings, duplicate-looking rows, the oldest rows.
- Test backward when a rollback is promised. A rollback nobody ran is a guess.
- For an expand-migrate-contract change, test the old code against the new schema and the new code against the old schema. Both run during the deploy.
- Never point a test at a shared or production database.

For migration design itself use the `pro-database` plugin when it is installed.

## Native, optional or unavailable

- Native: the isolation and data guidance here, run with the project's own runner.
- Optional through the `qa-skills` row: `database-testing` and `test-data-management`. Use them when present and check that they are installed first.
- Unavailable: a container runtime or a real engine in CI that the project has not set up. Say so and mark the integration risk as not proven.
