# Test scenarios

One list for every agent that judges tests: the code-reviewer, the test-engineer and any agent that checks a diff's tests.
Walk it for each new function or component in the diff.

| Scenario | Example |
|---|---|
| Happy path | Valid input gives the expected output |
| Empty input | Empty string, empty array, null, undefined |
| Boundary values | Minimum, maximum, zero, negative |
| Error paths | Invalid input, network failure, timeout |
| Concurrency | Rapid repeated calls, out-of-order responses |

A scenario that does not apply to the code is skipped without comment.
A test of an error path asserts the state afterwards, not only that the call threw.
