# Service security review for Python web code

Detail for [SKILL.md](SKILL.md).
This file lists what to look for while reviewing FastAPI and Django code.
A full threat model or whole-repository audit belongs to `pro-security`; hand off with the evidence found here.
Guidance follows the OWASP cheat sheets and the framework deployment checklists (see [sources.md](sources.md)).

## Triage order

Review by blast radius, not by file order.

1. Anything that executes data: `pickle.loads`, `yaml.load` without a safe loader, `eval`, `exec`, `subprocess` with `shell=True`, `os.system`, template rendering of user strings, `__import__` on input.
2. Anything that builds a query or command from input: f-string SQL, `.raw()`, `.extra()`, `text()` with interpolation, `RawSQL`.
3. Anything that makes a request on behalf of input: `requests.get(url)`, `httpx`, webhooks, image fetchers, PDF renderers (server-side request forgery).
4. Anything that decides who may do what: auth dependencies, permission classes, object ownership checks, tenant filters.
5. Anything that holds a secret: settings, defaults, logs, error pages, exception reports.
6. Anything that reads or writes files by name from input.

## Decision table

| Finding | Why it matters | Fix | Proof |
| --- | --- | --- | --- |
| `pickle` or unsafe YAML on data from outside the process boundary | Arbitrary code execution on load | A data format with a schema (JSON with a model) | `rg -F -e "pickle.load(" -e "pickle.loads(" -e "yaml.load(" -e "yaml.unsafe_load" -e "marshal.loads"` returns only trusted-source uses with a comment saying why |
| SQL by string formatting | Injection | Parameter binding or the ORM expression language | A test that sends a quote character and gets a normal result |
| Fetching a user-supplied URL | Reaches cloud metadata endpoints and internal services | Allow-list of hosts, resolve and check the address after DNS, refuse private ranges, no redirects to other hosts, short timeout | A test that points the URL at a loopback address and expects refusal |
| Authenticated but not authorised | One user reads or edits another's rows (object-level authorisation) | Filter queries by the caller's tenant or owner in one shared place | A two-user test per route that takes an id |
| JWT decoded without fixing the algorithm, audience or issuer | Token forgery or token reuse across services | Pin algorithms, check `aud`, `iss` and expiry, rotate keys by key id | A test with an `alg: none` token and a token for another audience |
| CORS `allow_origins=["*"]` with credentials | Cross-site reads of authenticated responses | Explicit origins | A request with a foreign `Origin` gets no allow header |
| Response returns the ORM object whole | New columns leak (password hashes, internal flags) | Response model with listed fields | A test that adds a column and sees the response unchanged |
| Mass assignment: request model maps straight to the ORM | A caller sets `is_admin` or `account_id` | Separate input models; set ownership server side | A test posting extra fields and checking they are ignored or rejected |
| File path from input | Path traversal, overwrite | Generate names server side; resolve and check the path stays under the base | A test with `../` segments |
| Debug mode or default secret reachable in production | Remote information disclosure, session forgery | Environment-specific settings; fail start-up when a secret is missing | The framework's deployment check command returns clean |
| Unbounded request size, pagination or upload | Memory exhaustion | Body size limits at the proxy and framework, capped `limit` | A request over the cap is refused |
| Error handler returns exception text | Leaks internals | Generic body with a correlation id; details to logs | A forced error shows no stack in the body |

## FastAPI specifics

- Authorisation by dependency works only where the dependency is attached.
  Enumerate `app.routes` in a test and fail on any route outside an explicit public list.
- A `Depends` that returns the user is authentication.
  The check that this user may touch this row lives in the handler or a second dependency that takes the path parameter.
- Pydantic `model_validate` on untrusted input is the boundary.
  Disable coercion where the type matters (`strict`) for ids and money.
- Background tasks run after the response with the request's data.
  A task that re-reads the user from a session closed with the request fails or acts as nobody.

## Django specifics

- Run the deployment check (`manage.py check --deploy`) in CI and read each warning.
- `ALLOWED_HOSTS`, `SECURE_*`, `CSRF_TRUSTED_ORIGINS` and the `SECRET_KEY` come from the environment per deployment.
- A `ModelViewSet` with `queryset = Model.objects.all()` and no `get_queryset` filter is object-level exposure.
- `mark_safe` and `|safe` on user content defeat auto-escaping.
- `DEBUG = True` leaks settings on error pages; check that no environment can reach it with production data.

## Evidence that misleads

- A `Depends(get_current_user)` at the top of one router does not mean every router has it.
- A WAF filters inbound requests and never sees the server's outbound fetch.
  Internal callers that reach the service without passing the WAF are a second reason it cannot stand in for input validation.
- A clean dependency scan says known advisories are absent, not that the code is safe.
- A path parameter typed `int` blocks injection on that route and tells you nothing about the pattern elsewhere.

## What to ask when evidence is missing

- Which routes are public on purpose?
- Is the service reachable from other internal services without the gateway?
- Where do tenants or accounts appear in the data model?
- Who can upload files or register webhooks?

## When to hand off

Hand to `pro-security` (`/pro-security:security-audit` or `/pro-security:threat-model`) for supply chain, secrets in history, cloud permissions and full OWASP and STRIDE coverage.
This file covers the review a service engineer does before asking for that.

## Failure modes

- Reporting a generic best-practice list instead of the three things this code actually does.
- Fixing the sample route and leaving the same pattern in six others (search for the pattern).
- Treating a framework default as safe without checking the version in use.
