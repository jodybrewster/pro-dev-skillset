# Property-based testing and test strategy

Detail for [SKILL.md](SKILL.md).
Companion to [testing-with-pytest.md](testing-with-pytest.md), which covers fixtures, clocks and async tests.
Library behaviour follows the Hypothesis documentation (see [sources.md](sources.md)); check the installed version for option names.

## When a property test earns its place

An example test says "for this input the output is this".
A property test says "for every input of this shape something is always true".
It pays off where the input space is large and the rule is simple to state.

| Good fit | Property to state |
| --- | --- |
| Parsers and serialisers | `loads(dumps(x)) == x` (round trip) |
| Normalisers and canonicalisers | Applying twice equals applying once (idempotence) |
| Sorting, merging, diffing | Output is ordered, same multiset, same length |
| Money, units, date arithmetic | Associativity or conservation: parts add up to the whole |
| State machines such as a cart or a retry policy | Invariants hold after any sequence of operations (stateful testing) |
| Two implementations of one thing | New equals old on all inputs (differential) |
| Input validators | Anything accepted can be stored and read back; nothing rejected reaches the database |

A poor fit is code whose only rule is "calls the right service", which a mock test covers and code where stating the property is as complex as the code.

## Designing strategies

- Build strategies from the domain, not from primitives: a `strategy` for `Order` that respects its invariants beats filtering random dicts.
- Prefer constructing valid values over `assume()`.
  Heavy filtering makes the health check fail and wastes the run.
- Bound sizes and ranges to what production allows, then add an explicit strategy for the edges: empty, one, maximum, unicode, negative zero, leap day, timezone-aware and naive datetimes.
- Keep the failing example.
  Commit a `@example(...)` for every bug found so the regression survives a changed database of examples.
- Make runs deterministic in CI (a fixed derandomised profile) and keep a nightly profile with more examples.
  A flaky property test usually has an undeclared dependence on the clock, a global or the order of a set.

## Stateful and model-based testing

For a component with operations (add, remove, retry, expire), write a small model (a dict or a list) and a rule per operation.
The framework generates sequences and checks the real object agrees with the model after each step.
It finds order-dependent bugs that no hand-written example would try, such as "expire then retry then cancel".

## Test strategy at service scale

Pick the layer by what can break.

| Layer | Proves | Keep it for | Cost |
| --- | --- | --- | --- |
| Unit | A function's rule | Pure logic, validators, parsers | Fast, many |
| Component with real database | Queries, constraints, transactions, migrations | Anything touching SQL; use the real engine in a container rather than a different one | Seconds each |
| Contract | The shape another team or service depends on | Public APIs, events; generate from the schema | Few, strict |
| End to end | A user journey works | Two or three journeys | Slow, flaky if overused |

Rules that hold up:

- Do not mock what you own.
  Mocking your own repository layer proves the mock.
  Mock the network edge, not the inside.
- Use the same database engine as production for anything with SQL.
  SQLite stands in for Postgres until the first `JSONB`, advisory lock or isolation-level difference.
- Count queries on collection endpoints.
  An assertion on query count catches N+1 before production does.
- A coverage number says what ran, not what was checked.
  Use mutation testing on the few modules that hold money or access rules and read the surviving mutants.
- Quarantine a flaky test with an owner and a date.
  A flaky test left in the main suite trains the team to ignore red.
- Test the retry path: first call fails after the side effect, second call must not repeat it.

## Diagnosing a slow or flaky suite

1. Get the numbers: `pytest --durations=25` for the slowest tests and `-p no:randomly` versus random order for order dependence.
2. Separate fixtures from tests.
   `--setup-show` reveals a function-scoped database fixture rebuilt for every test.
3. Look for real network, real sleeps and real clocks.
4. Parallelism (`pytest-xdist`) exposes shared state: a fixed port, a shared temp file, a shared database schema.
   Fix the sharing before blaming the plugin.
5. A test that passes alone and fails in the suite leaks state: module globals, caches, monkeypatches not undone, event loops reused.

Misleading evidence to watch for: a test that fails only in CI is often a timezone, locale, file-system case sensitivity or CPU count difference, not "CI is flaky".

## What to ask when evidence is missing

- What does the suite time look like per layer and where does it run?
- Which tests have failed intermittently in the last month?
- Which modules hold the rules that cost most when wrong?

## Failure modes

- Property tests that re-implement the function under test as the oracle.
- A strategy so loose that most examples are rejected.
- A stateful test with no shrinking, so failures are 200-step sequences nobody can read.
- Mutation testing the whole repository once and abandoning it.
- Parametrize used to hide that a hundred cases are one case.
