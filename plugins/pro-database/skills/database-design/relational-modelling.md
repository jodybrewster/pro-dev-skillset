# Relational modelling

Relational is the default when integrity, joins and ad hoc questions matter.
It is also the store most teams already run, which counts in its favour.

## Normalisation

| Level | Rule of thumb | Denormalise when |
| --- | --- | --- |
| Third normal form | each fact stored once, columns depend on the key | a hot read joins many tables and the copy has a clear update path |
| Reporting copy | a flattened table for dashboards | refreshed on a schedule, never written by the application |
| Snapshot columns | copy price or address onto the order | the value must not change after the order is placed |

A snapshot is a business rule, not a performance trick.
Keep the live row and the snapshot distinct.

## Keys

| Choice | Good | Watch |
| --- | --- | --- |
| Identity or serial integer | small, ordered inserts | leaks volume, awkward across shards |
| UUID v4 | no coordination | random inserts fragment clustered indexes |
| UUID v7 or ULID | time-ordered, no coordination | check engine support |
| Natural key | meaningful, free uniqueness | changes break references, so avoid for mutable values |

In SQL Server the clustered key is the table's physical order, so a random GUID there costs page splits (check current docs for sequential options).
In PostgreSQL the heap has no clustered key but a random primary key index still has poorer locality.

## Constraints

Put rules in the database as well as the application.
The application has bugs and other writers exist.

```sql
CREATE TABLE orders (
  tenant_id   uuid        NOT NULL,
  order_id    uuid        NOT NULL,
  status      text        NOT NULL CHECK (status IN ('pending','paid','shipped')),
  total_cents bigint      NOT NULL CHECK (total_cents >= 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, order_id)
);

CREATE TABLE order_lines (
  tenant_id  uuid   NOT NULL,
  order_id   uuid   NOT NULL,
  line_no    int    NOT NULL,
  product_id uuid   NOT NULL,
  qty        int    NOT NULL CHECK (qty > 0),
  PRIMARY KEY (tenant_id, order_id, line_no),
  FOREIGN KEY (tenant_id, order_id) REFERENCES orders (tenant_id, order_id)
);
```

Putting `tenant_id` first in keys and in the foreign key stops a line from pointing at another tenant's order.

## JSON columns

A JSON column suits attributes that vary by row and are read as a whole.
It does not suit fields you join on, filter heavily or constrain.

| Need | Use |
| --- | --- |
| Flexible per-product attributes, read together | JSONB (PostgreSQL), JSON (MySQL), `nvarchar(max)` with `ISJSON` or the JSON type (SQL Server, check current docs) |
| Filter on one attribute often | promote it to a real column |
| Index inside the JSON | GIN index on JSONB in PostgreSQL, generated column plus index in MySQL and SQL Server |

```sql
ALTER TABLE products ADD COLUMN attrs jsonb NOT NULL DEFAULT '{}';
CREATE INDEX products_attrs_gin ON products USING gin (attrs);
SELECT product_id FROM products WHERE attrs @> '{"colour":"green"}';
```

This often removes the case for a second document store.

## Row-level security

PostgreSQL and SQL Server can filter rows by a session value, so a missing `WHERE tenant_id = ...` in application code does not leak data.

```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON orders
  USING (tenant_id = current_setting('app.tenant_id')::uuid);
```

Set the value per connection or transaction from the verified token.
Table owners and superusers bypass policies unless forced (check current docs).
Test with a connection for tenant A that tries to read tenant B.

## Schema evolution

- Add nullable columns or columns with defaults.
- Backfill in batches, then add the constraint.
- Drop a column only after nothing reads it.
- Migration mechanics and locking belong to `database-engineering`.

## Decision table

| Situation | Choice |
| --- | --- |
| Integrity across entities, varied queries | relational with constraints |
| One aggregate read by key, rare joins | consider document ([document-modelling.md](document-modelling.md)) |
| Some flexible attributes | JSON column on the relational table |
| Hierarchy of modest depth | recursive query ([graph-modelling.md](graph-modelling.md)) |
