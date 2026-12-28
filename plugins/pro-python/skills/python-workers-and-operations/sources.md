# Sources

Fetched with `curl -sL`, checked 2026-12-28.
The text of this skill is written in its own words.

| Page | Used for |
| --- | --- |
| https://docs.celeryq.dev/en/stable/userguide/tasks.html | Early acknowledgement by default, `acks_late` and the possibility of running more than once, `autoretry_for`, `retry_backoff`, `retry_jitter`, `max_retries`, the definition of an idempotent task |
| https://docs.celeryq.dev/en/stable/faq.html | Retry versus `acks_late` guidance |
| https://docs.pytest.org/en/stable/how-to/fixtures.html | Fixture scopes, `yield` teardown, `conftest.py` |
| https://docs.python.org/3/library/asyncio-task.html | `TaskGroup` as the modern alternative to `create_task`, timeouts |
| https://fastapi.tiangolo.com/async/ | Sync handlers run in a threadpool |

Not fetched and left as "check current documentation": broker visibility timeout values for Redis and SQS, gunicorn and uvicorn worker class names (the gunicorn design page returned 404 on 2026-12-28), py-spy and memray options and OpenTelemetry setup steps.
