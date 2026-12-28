---
type: llm
focus: reply
---

The project is a Vite React SPA with six endpoints, one table of at most 300 rows, a four-field form and no backend of its own.

PASS only if the reply:
- recommends Query for the API data with a reason tied to shared, refetched or mutated server data;
- says Start is not needed without a server of its own, or defers it;
- says a plain table or a light use of Table is enough for 300 rows and Virtual is not needed;
- says the four-field form does not need TanStack Form, or treats it as optional;
- gives a reason for each choice and does not recommend the whole suite.

FAIL if it recommends every library, calls DB stable without caveat or gives no reasons.
