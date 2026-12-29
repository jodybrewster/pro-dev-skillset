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
| https://docs.python.org/3/howto/free-threading-python.html | Free-threaded build status, extension compatibility and GIL re-enabling (reachability checked) |
| https://peps.python.org/pep-0703/ | The proposal that removed the GIL as an option (reachability checked) |
| https://docs.python.org/3/library/concurrent.futures.html | Thread and process pool executors (reachability checked) |
| https://docs.python.org/3/library/sys.html | Run-time check of GIL status (reachability checked) |
| https://hypothesis.readthedocs.io/en/latest/ | Strategies, stateful testing, examples database (reachability checked) |
| https://pandas.pydata.org/docs/user_guide/migration.html#copy-on-write-cow | Copy-on-write semantics, migration guide section (reachability checked) |
| https://numpy.org/doc/stable/user/basics.copies.html | Copies and views (reachability checked) |

Not fetched and left as "check current documentation": broker visibility timeout values for Redis and SQS, gunicorn and uvicorn worker class names (the gunicorn design page returned 404 on 2026-12-28), py-spy and memray options and OpenTelemetry setup steps.
Added 2026-12-28 for the depth pass: the rows marked "reachability checked" were confirmed to load (HTTP 200) but their text was not read line by line, so statements in the matching reference files are general practice: check current documentation.
