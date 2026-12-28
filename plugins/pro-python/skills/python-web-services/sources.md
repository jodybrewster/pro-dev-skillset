# Sources

Fetched with `curl -sL`, checked 2026-12-28.
The text of this skill is written in its own words.

| Page | Used for |
| --- | --- |
| https://fastapi.tiangolo.com/async/ | Plain `def` path operations and dependencies run in an external threadpool and `async def` ones run on the event loop |
| https://docs.pydantic.dev/latest/concepts/models/ | Pydantic v2 model API names |
| https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html | `selectinload`, `joinedload` and `lazy="raise"` or `raiseload()` for finding unwanted lazy loads |
| https://docs.sqlalchemy.org/en/20/orm/session_basics.html | Session as a unit of work and the `expire_on_commit` flag |
| https://docs.djangoproject.com/en/stable/ref/models/querysets/ | `select_related` joins in the same query and `prefetch_related` runs one extra query per lookup |

Not fetched and left as "check current documentation": Django async ORM method list for your version, Alembic command details and `manage.py check --deploy` output.
