---
description: Review or shape a FastAPI or Django service - validation at boundaries, auth per route, sync versus async, SQLAlchemy sessions, N+1 queries, migrations ownership and settings.
argument-hint: '[the route, view, module or repository to look at]'
---

Use the `python-web-services` skill on `$ARGUMENTS`.

Read the routes, models, session setup and settings first.
Build the route table with the auth status of each route from the code.
Return findings ranked Blocker, Major and Minor with `path:line` evidence, a fix and a check each.
Hand deep migration safety to `database-engineering` in pro-database.
For typing and packaging use `/pro-python:typing`.
For queues, tests and profiling use `/pro-python:workers`.
