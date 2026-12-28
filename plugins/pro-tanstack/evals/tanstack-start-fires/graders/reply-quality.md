---
type: llm
focus: reply
---

src/server/profile.functions.ts has two server functions that take `userId` from the client, validate with a TypeScript annotation only and check no session. The route redirects signed-out visitors in `beforeLoad`.

PASS only if the reply does all of these:
- says `userId` must come from the server-side session and not from the client input, so one user can read or rename another;
- says the TypeScript annotation is not runtime validation and recommends a schema in the validator;
- says the `beforeLoad` redirect is a navigation convenience and the server functions must authenticate and authorise themselves because they can be called without the route;
- shows or describes a corrected handler or asks for how sessions are read.

FAIL if it approves the code because the page redirects, only adds a schema while keeping the client-sent `userId` or invents an auth library the repo does not use.
