# Sources - tanstack-query

Checked 2026-12-28 with `curl -sL` on the raw Markdown of the TanStack docs (current major v5; `@tanstack/react-query` 5.109.0 on npm that day).
Text in this skill is original prose written from these pages.

## TanStack Query guides (https://tanstack.com/query/latest/docs/framework/react/overview)

- query-keys: https://tanstack.com/query/latest/docs/framework/react/guides/query-keys
- important-defaults: https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults (stale by default, `gcTime` 5 minutes, 3 retries with backoff, `staleTime` `'static'`)
- query-invalidation, invalidations-from-mutations: https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation
- optimistic-updates: https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates (variables approach, `onMutate` snapshot and rollback)
- mutations: https://tanstack.com/query/latest/docs/framework/react/guides/mutations (no retry by default)
- dependent-queries, parallel-queries: https://tanstack.com/query/latest/docs/framework/react/guides/dependent-queries
- query-retries: https://tanstack.com/query/latest/docs/framework/react/guides/query-retries (server retries default 0)
- query-cancellation: https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation
- suspense: https://tanstack.com/query/latest/docs/framework/react/guides/suspense
- ssr: https://tanstack.com/query/latest/docs/framework/react/guides/ssr (per-request client, `clear()` with finite `gcTime` on the server)
- advanced-ssr: https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr (HydrationBoundary, pending query dehydration, Server Actions caveat, persist adapter caveat)
- testing: https://tanstack.com/query/latest/docs/framework/react/guides/testing (fresh client, `retry: false`)
- reference, UseSuspenseQueryOptions omits `enabled`: https://tanstack.com/query/latest/docs/framework/react/reference/interfaces/UseSuspenseQueryOptions

## TanStack Start with Query

- https://tanstack.com/start/latest/docs/framework/react/guide/tanstack-query (page marked updated 2026-09-11, tested with react-start 1.168.52 and react-query 5.102.0): client per router, `setupRouterSsrQueryIntegration`, account isolation beyond SSR, `Cache-Control: private, no-store` on personalised responses.

## API check

Checked 2026-12-28 by `npm pack` and reading the `.d.ts` files, nothing executed: `@tanstack/query-core` 5.109.0.
`QueryClient` has `query()`, `ensureQueryData()`, `fetchQuery()` and `prefetchQuery()`; `environmentManager.isServer()` and a top-level `isServer` are both exported.

## Judgement, not from a source

- The key order `[tenantId, userId, ...]`, the sample retry function and the test table are this plugin's recommendations.
  The docs say a key should list every input to the `queryFn` and that account data needs isolating; they do not prescribe an order.

## Added in the depth pass (checked 2026-12-28, raw Markdown from the TanStack Query repository)

- Query invalidation guide: what `invalidateQueries` marks and refetches, prefix, `exact` and `predicate` matching.
- Important defaults guide: `staleTime`, `'static'` versus `Infinity`, `gcTime` 5 minutes, retry default.
- Mutations guide: `scope.id` for serial mutations, mutation retry default of none, callbacks on settle.
- Optimistic updates guide: UI-level optimism through `variables` and the cache-level approach.
- Updates from mutation responses guide: `setQueryData` from a response.
- Network mode guide: `online` default, `always`, `fetchStatus` paused.
- Placeholder and initial query data guides: placeholder data is not written to the cache, `initialData` is treated as fresh, `initialDataUpdatedAt`.
- Infinite queries guide: sequential refetch of all pages and `maxPages`.
- Query cancellation guide: the `signal` in a query function and state reverting on cancel.

Not verified: persisted mutation resume after reload (registered defaults by `mutationKey`), cache persistence and buster options, `select` stability and structural sharing behaviour; these are written from general knowledge of the library and need a check against the installed version.
