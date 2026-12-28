---
name: python-web-services
description: Use for FastAPI and Django service design and review - "FastAPI route", "Pydantic v2 model", "dependency injection", "auth on every route", "object-level permission", "blocking call in async def", "SQLAlchemy session", "N+1 query", "selectinload", "select_related", "prefetch_related", "Alembic or Django migration", "settings and secrets". Reads the routes, models, session setup and settings first and returns findings with file evidence and a check for each. Not for typing and packaging (python-typing-and-packaging), not for Celery, pytest or profiling (python-workers-and-operations), not for deep migration safety (pro-database database-engineering) and not for a security audit (pro-security).
---

# Python web services

## Overview

This skill reviews and shapes request-handling code in FastAPI and Django services.
It looks at the boundary (validation and auth), the concurrency model (sync or async), the data access (sessions and queries) and the configuration.
It reports what the code does, with file and line evidence, then what to change and how to prove it.

## When to use

- A route, view or serializer is being added or reviewed.
- A service mixes `async def` with blocking libraries or has latency that grows with list size.
- Auth is checked in some handlers and nobody knows if it is checked in all.
- A SQLAlchemy session or a Django queryset is used across a request, a task or a thread.
- Settings, secrets or migrations are being organised.

## When to stay quiet

- A one-line question ("what does `Depends` do") gets a one-line answer.
- Typing, packaging and ruff go to `python-typing-and-packaging`.
- Queues, pytest and profiling go to `python-workers-and-operations`.
- Deep migration safety (locks, backfills, expand and contract) goes to `database-engineering` in pro-database by name.
  This skill only says who owns migrations and where they run.
- A security audit or threat model goes to pro-security.
  This skill flags missing auth checks it sees and stops there.
- A CSS change or a question in another language needs none of this.

## Evidence collection

Read first.
Ask at most four questions and only for what the files cannot show.

1. Entry points: `main.py`, `app/`, `urls.py`, `asgi.py`, `wsgi.py`, the server command in the Dockerfile or Procfile.
2. Routes: every `@router.get`, `@app.post`, `path(` and `class ...ViewSet`.
   List them in a table with the auth dependency or permission class each one carries.
3. Models and schemas: Pydantic classes, serializers, ORM models and where each crosses a boundary.
4. Session and connection setup: `sessionmaker`, `get_db`, `DATABASES`, pool settings.
5. Settings: `BaseSettings`, `settings.py`, `.env` handling and what is committed.
6. Migrations: the `alembic/` or `migrations/` folders and the deploy step that runs them.
7. Questions when needed: which routes are public by design, how many workers and what the database connection limit is.

## Decision criteria

| Area | Rule |
| --- | --- |
| Validation | Every request body, query and header goes through a model; no raw `dict` or `request.json()` past the edge |
| Output | A response model that lists fields, never the ORM object serialised whole |
| Auth | One dependency or permission class applied at router or viewset level, with public routes listed as exceptions |
| Object access | Authentication says who; each handler that takes an id also checks that this caller may touch that row |
| Sync or async | `async def` only when every call inside it awaits; otherwise plain `def`, which FastAPI runs in a threadpool |
| Sessions | One session per request or per unit of work, closed on exit, never shared across tasks or threads |
| Queries | Count queries per request in a test; collection endpoints load relations in bulk |
| Config | Typed settings read at start-up, secrets from the environment or a secret store, none in git |

Framework detail is in [fastapi.md](fastapi.md), [django.md](django.md) and [sqlalchemy.md](sqlalchemy.md).
For a security-minded review read [service-security.md](service-security.md); it lists what to hand to `pro-security`.
For a blocking call in an `async def` route read [concurrency-and-the-gil.md](../python-workers-and-operations/concurrency-and-the-gil.md).
Dated facts and links are in [sources.md](sources.md).

## Worked example

A fictional service, `larkspur-orders`, has this route.

```python
@router.get("/orders/{order_id}")
async def get_order(order_id: int, db: Session = Depends(get_db)):
    rate = requests.get(f"https://rates.example.test/{order_id}").json()
    row = db.execute(text(f"select * from orders where id = {order_id}")).first()
    return {**row._mapping, "rate": rate}
```

Findings:

1. Blocker: SQL built with an f-string. An id from a path parameter is typed `int` here, so the first exploit needs a different route, but the pattern is copied elsewhere.
   Fix: `select(Order).where(Order.id == order_id)`.
   Check: grep the repository for `text(f"` and `execute(f"` and expect none.
2. Major: `requests.get` inside `async def` blocks the event loop for every other request on that worker.
   Fix: `httpx.AsyncClient` with a timeout, or make the route a plain `def`.
   Check: a test that runs two slow requests concurrently and asserts they overlap.
3. Major: no auth dependency and no owner check on `order_id`.
   Fix: `Depends(current_user)` and filter on `Order.account_id == user.account_id`.
   Check: a test that requests another account's order and expects 404.
4. Minor: no response model, so any column added to `orders` is exposed.

## Difficult case

The service is Django with some async views and a sync ORM.
Calling the ORM from an async view raises an error or needs `sync_to_async`, which moves the call to a thread.
Count what the view does: if it is mostly ORM work, a sync view is simpler and not slower.
Keep async for views that wait on several remote calls.

## Failure modes

- A `get_db` dependency that commits on success and hides partial writes.
- A session stored on a module global or passed into a background task after the request ended.
- Lazy loading triggered inside `response_model` serialisation.
- Auth added to the router but a second router mounted without it.
- A migration run at application start-up on every replica.
- `DEBUG = True` or a default `SECRET_KEY` reachable in production settings.
- Pydantic v1 idioms (`.dict()`, `class Config`) on a v2 install.

## Verification

- A route table with auth status per route, produced from code and checked by a test that lists routes without the dependency.
- A query-count assertion on each collection endpoint.
- A concurrency test for each async route that calls out.
- `rg` for f-string SQL, `requests.` in async files and `time.sleep` in async files returns nothing.

## Output

A route and risk table, then findings ranked Blocker, Major and Minor with evidence (`path:line`), the fix and the check.
Unknowns last.
