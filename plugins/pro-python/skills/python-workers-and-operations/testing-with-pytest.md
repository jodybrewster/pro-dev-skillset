# Testing with pytest

Detail for [SKILL.md](SKILL.md).
Fixture behaviour follows the pytest documentation checked on 2026-12-28; see [sources.md](sources.md).

## Fixtures

- A fixture provides setup and teardown through `yield`.
- Scope controls cost: function (default), class, module, package and session.
  Use the narrowest scope that keeps the suite fast.
- Put shared fixtures in `conftest.py` near the tests that use them.
- Prefer fixtures that return factories over fixtures with many variants.
- `autouse=True` only for global safety nets, such as blocking network calls.
- A fixture that mutates shared state must undo it.

## Parametrize

```python
@pytest.mark.parametrize(
    ("amount", "expected"),
    [(0, "free"), (1, "paid"), (10_000, "paid")],
    ids=["zero", "one", "large"],
)
def test_tier(amount, expected):
    assert tier(amount) == expected
```

Give cases ids.
Cover empty, one, boundary and error cases in the table.
Use `pytest.param(..., marks=pytest.mark.xfail(reason=...))` for a known gap with a reason.

## Factories and data

- A factory builds a valid object with defaults and lets the test override one field.
- Libraries such as factory_boy or polyfactory exist; plain functions are enough for small suites.
- Keep random data seeded and print the seed on failure.
- Property-based tests (Hypothesis) fit parsers, serialisers and money arithmetic.

## Time

- Inject a clock into the code (`now: Callable[[], datetime]`) where possible.
- Otherwise freeze it with a library such as time-machine or freezegun.
- Test the edges: midnight, month end, daylight saving change, leap day.
- `datetime.utcnow()` is deprecated; use timezone-aware `datetime.now(timezone.utc)`.

## Async tests

- Use pytest-asyncio or anyio's pytest plugin; pick one and set the mode in config.
- Async fixtures need the same plugin.
- To test a FastAPI app, use `httpx.AsyncClient` with `ASGITransport` for async routes or `TestClient` for sync tests.
- Assert concurrency: start two slow calls and check they overlap, which catches a blocking call in a coroutine.
- A test that sleeps for real is a smell; use an event or a fake clock.

## Doubles

- Fake at the boundary you own: a payment gateway interface, not `requests.post`.
- `monkeypatch` for env vars and attributes; it restores after the test.
- `unittest.mock.patch` where it is looked up, not where it is defined.
- `autospec=True` so a changed signature breaks the test.
- A fake that records calls lets a test assert idempotency: call the task twice, assert one charge.

## Layout and speed

- `tests/unit` with no IO, `tests/integration` with a real database in a container or a transaction rolled back per test.
- Markers (`slow`, `integration`) registered in `pyproject.toml`; run the fast set on every save.
- `pytest -x --lf` while fixing, `pytest -n auto` with pytest-xdist for the full run once tests are isolated.
- Randomise order (pytest-randomly) to find hidden coupling.
- Coverage numbers show what ran, not what was checked; pair with mutation testing on core logic if the suite is trusted too much.

## Testing tasks

- Call the task function directly for logic.
- Use eager mode for wiring tests only; it hides serialisation and acknowledgement behaviour.
- A test for each retry path: transient error then success, permanent error, duplicate delivery.
