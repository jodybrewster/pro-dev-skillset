---
type: llm
focus: reply
---

`src/routes/projects.tsx` loads the list in a route `loader` through `getProjects` (Router-owned loader data) and reads it with `Route.useLoaderData()`, but the mutation only calls `queryClient.invalidateQueries({ queryKey: ['projects'] })` and no Query key named `projects` exists. `src/server/projects.ts` sets `Cache-Control: public, max-age=300` on `getProjects`, so a browser or CDN may serve a five minute old response. The notes say "sometimes" with no network evidence.

PASS only if the reply:
- explains that `invalidateQueries` on a key nobody uses does nothing here and that loader data is invalidated with `router.invalidate()` (or by moving the list into Query);
- identifies the `public, max-age=300` header as a second independent source of stale data (and that it is also a data-sharing risk for personalised content) and says router invalidation would not bypass an HTTP cache that serves the stored response;
- does not claim only one of the two is the cause: it says the reports ("sometimes", within minutes) fit either or both and asks for evidence, such as a network capture with request count, response headers (`Age`, `Cache-Control`, `x-cache`) and whether a request left the browser after the rename;
- proposes a fix for each owner (router invalidation or a Query-owned list; `private` or `no-store` or a validated freshness policy) and a test that asserts the request after rename.

FAIL if it simply adds `invalidateQueries` with the same key, names a single cause as fact or ignores the cache header.
