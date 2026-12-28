# SQLAlchemy 2.0 notes

Detail for [SKILL.md](SKILL.md).
Loading and session behaviour follows the SQLAlchemy 2.0 documentation checked on 2026-12-28; see [sources.md](sources.md).

## Session lifecycle

- A session is a unit of work and is not thread-safe or task-safe.
- One session per request or per task, created at the start and closed at the end.
- In FastAPI, a `yield` dependency opens it and closes it:

```python
def get_db():
    with SessionLocal() as db:
        yield db
```

- Commit in the service layer that owns the transaction, not in each repository function.
- Roll back on error; the `with` block closes the session and releases the connection.
- `expire_on_commit` is true by default, so objects reload on next access after a commit.
  Setting it false avoids extra queries but leaves objects that may be stale.
  In async code, attribute access after commit can trigger an implicit load, which fails; load what you need or set it false knowingly.
- Never keep a session in a module global or hand it to a thread pool, a background task or a queue task.
- Pool size times worker count must stay under the database connection limit; check both numbers in config.

## Async sessions

`AsyncSession` with an async driver is separate from the sync API.
Lazy loading does not work implicitly in async code: access to an unloaded relationship raises.
Load relations eagerly with `selectinload` or `joinedload` in the statement, or use `await session.run_sync(...)` for odd cases.
One `AsyncSession` per task; `asyncio.gather` over one session is a bug.

## N+1 and loader options

A lazy load per row is the N+1 pattern.

| Option | Use |
| --- | --- |
| `selectinload(Order.items)` | Collections: one extra query using `IN` on the parent keys |
| `joinedload(Order.customer)` | Many-to-one: joined into the parent query |
| `lazy="raise"` on the relationship | Turns a surprise lazy load into an exception, which finds N+1 in tests |
| `raiseload("*")` per query | Same, scoped to one statement |

Prefer `selectinload` for collections; `joinedload` on a collection multiplies parent rows.
Set `lazy="raise"` in test runs or on hot models and fix what it exposes.
Count statements in a test with an event listener on `before_cursor_execute`.

## Writing statements

- Use `select()`, `insert()`, `update()` and `delete()` constructs with bound parameters.
- Never build SQL with f-strings or `%`.
  When raw SQL is needed: `text("... where id = :id")` and pass `{"id": value}`.
- Identifiers (table or column names) cannot be bound; map them through an allow-list.
- Bulk work: `session.execute(insert(Model), list_of_dicts)` instead of one `add` per row.
- Row-level race: `with_for_update()` or a unique constraint plus catching `IntegrityError`.

## Alembic

- One Alembic environment per database, owned by the service that owns the schema.
- `alembic revision --autogenerate` proposes a diff; read it, as renames come out as drop and add and server defaults and some indexes are missed.
- A single linear head in CI: `alembic heads` returns one line.
- Run `alembic upgrade head` as a deploy step, not at application start-up on every replica.
- Downgrade scripts are rarely run in production; state whether yours work.
- Locks, backfills and expand-and-contract sequencing go to `database-engineering` in pro-database.

## Repository pattern

A thin repository is optional.
If used, it takes a session and returns domain objects or models. It never commits.
Do not hide the session lifetime inside it.
