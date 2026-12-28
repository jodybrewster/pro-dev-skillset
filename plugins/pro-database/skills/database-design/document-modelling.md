# Document modelling

Document stores reward reading one aggregate in one request.
They punish ad hoc joins and unbounded growth.

## Embed or reference

| Signal | Embed | Reference |
| --- | --- | --- |
| Read together almost every time | yes | no |
| Child count bounded and small | yes | no |
| Child changes independently and often | no | yes |
| Child shared by many parents | no | yes |
| Child needs its own queries | no | yes |
| Parent plus children must be atomic | yes | needs a transaction |

An order with up to 50 lines embeds its lines.
A product shared by all orders is referenced, with a snapshot of name and price on the line.
An array that grows with time, such as every event on an account, never belongs inside one document.

## Choosing the key

The partition key (Cosmos DB) or shard key (MongoDB) decides distribution and cost.

| Test | Pass | Fail |
| --- | --- | --- |
| Cardinality | thousands of values or more | a handful, such as status or country |
| Write distribution | writes spread over many values | one value takes most writes |
| Query presence | dominant queries supply it | queries fan out across all partitions |
| Growth | one value stays under the per-partition limit | one value can grow past it |

Write the values and their expected share of traffic next to the key before deciding.

## Cosmos DB (NoSQL API)

Fictional case: an `orders` container keyed on `/status` with values pending, paid and shipped.
Most writes carry pending, so one logical partition is hot.
Throughput is divided across physical partitions, so the idle ones cannot lend their share (check current docs).
The access patterns are get an order by id, list a tenant's orders and list a tenant's orders by status.

Fix: `/tenantId` as the partition key, or hierarchical keys when one tenant can outgrow a logical partition.

```json
"partitionKey": { "paths": ["/tenantId", "/orderId"], "kind": "MultiHash", "version": 2 }
```

Hierarchical keys let one large tenant spread over several physical partitions while queries that supply both values stay single-partition (check current docs for the supported API version and limits).
Keep `status` as an ordinary property.

```sql
SELECT * FROM c WHERE c.tenantId = @t AND c.orderId = @o
SELECT * FROM c WHERE c.tenantId = @t AND c.status = @s
```

The second query supplies only the first path, so it stays within the tenant's partitions and does not fan out across the account.
Cross-partition queries are legal and cost more as partitions grow.
A transaction batch applies only within one logical partition, so keep atomic units under one key value.
Choose the consistency level per account or request: strong, bounded staleness, session, consistent prefix or eventual.
Session suits most user-facing reads and costs less than strong (check current docs for the cost relationship).

## MongoDB

```js
db.orders.createIndex({ tenantId: 1, customerId: 1, createdAt: -1 })
sh.shardCollection("shop.orders", { tenantId: "hashed" })
```

| Shard key | Effect |
| --- | --- |
| Monotonic value such as a timestamp or ObjectId | all inserts hit the last chunk |
| Hashed key | even writes, no efficient range scans on that key |
| Compound `{ tenantId, orderId }` | tenant locality plus spread inside a tenant |
| Low-cardinality field | few chunks, jumbo chunks that cannot split |

Check current docs for resharding support before assuming a key can be changed later.
Multi-document transactions exist but cost more than single-document writes, so model around single-document atomicity first.

## Schema evolution

- Add optional fields and treat absence as the default.
- Store a `schemaVersion` on documents and read old versions in code.
- Migrate lazily on write or in a background job.
- A reshaped document that every reader must understand at once needs a coordinated release.

## Hot partition checklist

1. Which key value takes the most writes?
2. Can that value exceed one logical partition's limit?
3. Do the dominant queries supply the key?
4. Does the key include a high-cardinality component such as tenant or entity id?
5. Is there a plan to observe per-partition consumption after release?
