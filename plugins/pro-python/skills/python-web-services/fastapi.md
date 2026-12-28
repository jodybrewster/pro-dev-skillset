# FastAPI notes

Detail for [SKILL.md](SKILL.md).
Behaviour of `def` and `async def` follows the FastAPI documentation checked on 2026-12-28; see [sources.md](sources.md).

## Sync or async

A path operation declared with plain `def` is run in an external threadpool and awaited, so it does not block the server.
A dependency declared with plain `def` is treated the same way.
A path operation declared with `async def` runs on the event loop.
Any blocking call inside it stalls every request on that worker.

Rule of thumb:

- The function awaits a library that has an async API: `async def`.
- The function calls a blocking library (a sync database driver, `requests`, file reads, CPU work): plain `def`.
- Mixed: split the blocking part into a plain function and call it with `run_in_threadpool` or `anyio.to_thread.run_sync`.
- CPU-heavy work belongs in a worker process, not in either kind of handler.

The threadpool is finite.
Many slow `def` handlers can exhaust it, so measure rather than assume.

## Pydantic v2 at the boundary

- Request bodies, query groups and headers are models.
- Use separate input and output models: `OrderIn`, `OrderOut`.
- `response_model` filters the output and documents it.
- v2 names: `model_validate`, `model_dump`, `model_config = ConfigDict(...)`, `field_validator`, `model_validator`.
  v1 names (`parse_obj`, `.dict()`, `class Config`, `@validator`) on a v2 install are a finding.
- `extra="forbid"` on input models catches typos in client payloads.
- Use `Field` constraints (`ge`, `max_length`) instead of checks in the handler.
- `from_attributes=True` reads an ORM object into a model.
  Make sure lazy relationships are loaded before that call.

## Dependencies

- Put auth on the router: `APIRouter(dependencies=[Depends(require_user)])`.
- A dependency with `yield` is the place for a session or a client: cleanup runs after the response.
- Exceptions raised after the response has started cannot change the status code, so commit and error handling in a yield dependency needs a test.
- Override dependencies in tests with `app.dependency_overrides`.
- Cache-per-request is the default for the same dependency in one request.

## Auth per route

Produce the table from code.

```python
def dep_names(dependant):
    # Walk nested dependencies; instances such as HTTPBearer() have no __name__.
    out = []
    for d in dependant.dependencies:
        out.append(getattr(d.call, "__name__", type(d.call).__name__))
        out.extend(dep_names(d))
    return out

for r in app.routes:
    deps = dep_names(r.dependant) if hasattr(r, "dependant") else []
    print(r.path, sorted(getattr(r, "methods", [])), deps)
```

A route with no auth dependency must appear on a short list of public routes with a reason.
Object-level checks are separate: the dependency proves the user, the handler proves the user may read this id.

## Background work

`BackgroundTasks` runs after the response in the same process.
It is fine for a fast, best-effort task.
Work that must survive a restart or retry belongs on a queue; see `python-workers-and-operations`.
Never pass a request-scoped session into a background task.

## Lifespan and settings

Create shared clients (HTTP client, pool) in the lifespan handler and close them there.
Read settings once through a cached function and inject it with `Depends`.
Do not construct clients at import time: tests and workers import the module too.

## Errors

Raise `HTTPException` or a domain exception with a registered handler.
Do not return 200 with an error body.
Do not leak stack traces or driver messages in responses.
