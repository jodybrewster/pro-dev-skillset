# Data access: EF Core, Dapper and ADO.NET

Depth for [SKILL.md](SKILL.md).
Query performance in EF Core goes to the bridged `optimizing-ef-core-queries` when installed.

## Which one fits

| Choice | Fits | Cost |
| --- | --- | --- |
| EF Core | Domain models with change tracking, migrations, many simple reads and writes, LINQ over a model | Generated SQL needs watching; tracking has overhead; bulk work is awkward |
| Dapper | Hand-written SQL, reporting reads, stored procedures, hot paths where you want to see every statement | No change tracking or migrations; you own mapping and SQL injection discipline |
| ADO.NET | Bulk copy, provider features nothing else exposes, a thin layer you control fully | Most code per query |

Mixing is normal: EF Core for the write model and Dapper for read-side reports.
Decide it once per bounded area and write down why, so the next change does not add a third path.

## Dapper rules

- Always parameterise.
  Pass an object or `DynamicParameters`.
  Never concatenate or interpolate user values into SQL.
  A `LIKE` value is a parameter too, with the wildcards added to the value.
- Dynamic column or table names cannot be parameters.
  Map them from an allow list in code.
- `IN` lists: Dapper expands a collection parameter, so pass `@Ids` with an enumerable and check the provider limit on parameter counts.
- Multi-mapping: `QueryAsync<Order, Customer, Order>(sql, map, splitOn: "CustomerId")` needs the split column name to match where the second object starts.
  Check the column order.
  Handle a null child on outer joins.
- Pass the token through `CommandDefinition` so cancellation reaches the driver.
- Buffer or stream on purpose: `buffered: false` streams large reads and must be consumed before the connection closes.

## One transaction across both

EF Core and Dapper share a transaction only when they share a connection.

```csharp
await using var tx = await db.Database.BeginTransactionAsync(ct);
var conn = db.Database.GetDbConnection();
await conn.ExecuteAsync(new CommandDefinition(sql, args, tx.GetDbTransaction(), cancellationToken: ct));
db.Orders.Add(order);
await db.SaveChangesAsync(ct);
await tx.CommitAsync(ct);
```

- Pass `tx.GetDbTransaction()` to every Dapper call or the statement does not take part in it.
  Some providers throw and others commit the statement on its own, so check your provider.
- Keep the transaction short and local to one database.
  A transaction cannot span a broker publish or an HTTP call; use an outbox row written in the same transaction for the message.
- EF Core's execution strategy (retry on transient failure) needs the whole unit wrapped in `strategy.ExecuteAsync`, otherwise a user-started transaction throws.

## Connection lifetime

- Open late, close early.
  Connections are pooled, so disposing returns one to the pool.
- Do not store a `DbConnection` or a `DbContext` in a field of a singleton.
  See [di-lifetimes.md](../dotnet-async-and-hosting/di-lifetimes.md).
- A `DbContext` is not thread safe.
  Never share one across parallel tasks.
- A long-held connection during an HTTP call to a third party exhausts the pool under load.
- Set command timeouts on purpose and pass the token.

## Faults to look for

- Raw SQL built with string interpolation (`FromSqlRaw` with `$""`; use `FromSql` or `FromSqlInterpolated`, which parameterise).
- Tenant predicate missing from a Dapper statement.
- `SaveChanges` inside a loop.
- Reading with tracking when the data is read only, or the reverse.
- `async` over a synchronous driver call hidden in a repository.
- A repository method per screen that grows beyond reason.

## Checks

- A test with a quote and a semicolon in every user-controlled input finds no change in results.
- A test throws between the Dapper and the EF Core write and asserts neither persisted.
- A test with two tenants asserts the Dapper statements filter by tenant.
