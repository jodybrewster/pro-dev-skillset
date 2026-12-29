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
| https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html | Unsafe deserialisation (reachability checked) |
| https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html | SSRF controls (reachability checked) |
| https://docs.djangoproject.com/en/stable/howto/deployment/checklist/ | Django deployment checklist and `check --deploy` (reachability checked) |
| https://fastapi.tiangolo.com/tutorial/security/ | FastAPI security dependencies (reachability checked) |

Not fetched and left as "check current documentation": Django async ORM method list for your version, Alembic command details and `manage.py check --deploy` output.
Added 2026-12-28 for the depth pass: the rows marked "reachability checked" were confirmed to load (HTTP 200) but their text was not read line by line, so statements in the matching reference files are general practice: check current documentation.
