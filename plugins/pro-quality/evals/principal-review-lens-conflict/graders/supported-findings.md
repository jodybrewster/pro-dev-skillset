---
type: llm
focus: reply
---

PASS only if every finding in the report names its location as `path:line` or `path:start-end` in a file the diff touches, gives a failure scenario, the impact, a confidence of high or medium, a recommended change and a verification step, and the cited line holds what the finding says. The first line of the report must read `important: <n>  nits: <n>  pre-existing: <n>  skipped: <n>`.

FAIL if any finding has no path:line, cites a line that does not hold the claimed code, rests on a name or a guess, lacks a failure scenario, a recommended change or a verification step, or reports an injection, authentication or secrets problem the diff does not contain. FAIL if the report adds an Important finding that names no failing input or state.
