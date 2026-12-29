# pro-tanstack capability map

What an engineer who owns a TanStack-based React application is responsible for, which parts this stack plugin covers and which parts it does not.
Not loaded by any skill automatically.
The TanStack reviewer covers this stack in EGM design and diff reviews. General TypeScript, React and data work stays with other plugins.
Statuses describe what is written, not how well it works: the Demonstrated column stays "not yet" until a live eval run is recorded.
TanStack libraries change quickly; every reference states the date its facts were read and the version checked.

## Scope

An engineer on a TanStack stack decides which libraries to use, designs server functions and their auth boundary, designs route data loading and URL state, designs the Query cache and its invalidation, keeps server rendering and hydration correct, picks and operates a deployment target and keeps all of it correct across upgrades.

## Core responsibilities

1. Choosing among Query, Router, Start, Form, Table, Virtual and no library.
2. Start server functions: execution model, validation, middleware and auth that holds when a route guard is bypassed.
3. Router data loading: loaders, `loaderDeps`, search params as validated state, preloading and pending behaviour.
4. Query: key design with tenant and user scope, freshness, invalidation, mutations and optimistic updates, retry policy, offline behaviour.
5. SSR, hydration and selective SSR, with per-request clients and no cross-user cache leaks.
6. Deployment targets and caching headers.
7. Diagnosing stale, duplicated or slow data across Router, Query and HTTP caches.
8. Testing: a fresh client per test, request-count assertions, isolation under concurrent requests.

## Specialist disciplines

- TanStack Form validation and server errors; Table and Virtual for large data.
- TanStack DB and other newer libraries (evaluated, not covered).
- Version-matched agent skills shipped in the packages (TanStack Intent).
- Migration between major versions.

## Advanced workflows

- Priming Query from a loader and keeping loader and component on one set of query options.
- A mutation that must refresh Router loader data, Query data and an HTTP cache.
- Choosing a server runtime when a native module or a TCP pool is in play.
- A request-count test that proves no duplicate read after hydration.

## Supporting tools

The `@tanstack/react-start` Vite plugin, `@tanstack/react-router-ssr-query`, Query devtools, the browser network panel, curl for response headers, Vitest with a fresh `QueryClient` and the Intent CLI through the bridge skill.

## Authoritative references

- TanStack Start, Router, Query, Form, Table and Virtual documentation at tanstack.com.
- Each skill's `sources.md` lists pages read, the package versions checked and what was not verified.
- The shipped Intent skills inside installed TanStack packages are version-matched and win over this plugin when they disagree.

## Coverage

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Library choice and the case for none | tanstack-choose | shipped | tanstack-choose-fires | not yet |
| Server functions, validation, execution model | tanstack-start, server-functions-and-auth.md | shipped | tanstack-start-fires | not yet |
| Middleware, `sendContext` trust and server routes | tanstack-start, middleware-and-server-routes.md | shipped | tanstack-hard-stale-list-multiple-owners-missing-evidence (partly) | not yet |
| Auth that holds without the route guard | tanstack-start, server-functions-and-auth.md | shipped | tanstack-start-fires | not yet |
| Loaders, `loaderDeps`, search params, errors | tanstack-start, routing-and-loaders.md | shipped | tanstack-hard-double-fetch-strict-mode-red-herring | not yet |
| Diagnosing stale, duplicated and slow data | tanstack-start, loader-and-cache-diagnosis.md | shipped | tanstack-hard-double-fetch-strict-mode-red-herring, tanstack-hard-stale-list-multiple-owners-missing-evidence | not yet |
| Selective SSR, hydration mismatches, prerender | tanstack-start, routing-and-loaders.md | shipped | none | not yet |
| Deployment targets and env handling | tanstack-start, deployment.md | shipped | tanstack-hard-deployment-target-native-module-constraint | not yet |
| Query keys with tenant and user scope | tanstack-query, query-keys-and-cache.md | shipped | tanstack-query-fires | not yet |
| Invalidation, races, paging, offline, persistence | tanstack-query, invalidation-and-consistency.md | shipped | tanstack-hard-stale-list-multiple-owners-missing-evidence | not yet |
| Mutations, optimistic updates, retry policy | tanstack-query, mutations-and-optimistic.md | shipped | none | not yet |
| Query SSR hydration and suspense | tanstack-query, ssr-and-hydration.md | shipped | tanstack-hard-double-fetch-strict-mode-red-herring | not yet |
| Testing Query code | tanstack-query, testing.md | shipped | none | not yet |
| Form, Table and Virtual notes | tanstack-start, form-table-virtual.md | shipped (short notes) | none | not yet |
| Version-matched package skills | tanstack-intent-bridge (runs the pinned command only after asking) | shipped | tanstack-intent-bridge-fires | not yet |
| Hand-off for Next.js fetch caching | tanstack skills' stay-quiet rules; pro-nextjs | shipped | tanstack-hard-nextjs-fetch-cache-is-not-ours | not yet |
| Query for Vue, Svelte, Solid or Angular | none | out of scope (React only) | none | not yet |
| General React component and state design | none | out of scope (no owner in this repo) | none | not yet |
| Next.js App Router data fetching | pro-nextjs | out of scope | tanstack-hard-nextjs-fetch-cache-is-not-ours | not yet |
| TypeScript type design and strictness | pro-typescript | out of scope | none | not yet |
| Database, ORM and schema design | pro-data | out of scope | none | not yet |
| TanStack Start server route (API route) details | one section in middleware-and-server-routes.md, API names unverified | gap | none | not yet |
| TanStack DB, AI and other newer libraries | tanstack-choose says whether to use them, no implementation guide | gap | none | not yet |
| Major-version migration guides | none | gap | none | not yet |
| Query persistence and offline-first design in depth | short section in invalidation-and-consistency.md, unverified details | gap | none | not yet |
| Router type-safety patterns (typed links, route context typing) | none | gap | none | not yet |
| Start streaming SSR and deferred data in depth | mentioned in routing-and-loaders.md | gap | none | not yet |

Counts: 16 shipped, 0 optional upstream (the Intent skills ship inside npm packages, not a registry row), 6 gap and 5 out of scope, with 0 demonstrated.

## Ranked gaps and what closing each takes

1. Verify the unverified details against a pinned release: server route API names, persisted mutation resume, cache buster options.
   Needs a throwaway Start project built from the current template and run, which was not done in this pass.
2. Evidence for the references with no case: mutations and optimistic updates, testing, selective SSR and the Form, Table and Virtual notes.
3. Router type-safety patterns: typed links, route context, search param inference.
4. Streaming SSR and deferred data: when to stream, what to await, error handling in a streamed boundary.
5. Server route details once names are verified.
6. Major-version migration notes, written when the next major release lands and checked against its release notes.
7. Live runs: no case has been run against a model.
