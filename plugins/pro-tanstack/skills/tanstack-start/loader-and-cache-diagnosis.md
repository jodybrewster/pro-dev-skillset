# Diagnosing loader, preload and cache behaviour

Part of [tanstack-start](SKILL.md).
Facts as documented on 2026-12-28 in the Router data loading, external data loading and preloading guides and the Start guide on TanStack Query; see [sources.md](sources.md).
Use this note when the symptom is "data is stale", "it fetches twice", "the page is slow to appear" or "the URL changes and nothing reloads".

## Know which cache owns the value

Three caches can hold the same data:

1. Router's loader cache, keyed by route and `loaderDeps`.
2. Query's cache, keyed by query key.
3. HTTP caches between the server and the user (CDN, browser).

Before changing anything, find which one produced the stale or repeated read.
Open the network panel, note the request count on first load, on navigation and on revisit and read the response headers.

## Documented defaults to check against

- Loader `staleTime` is 0: reusable data is stale at once and re-entering the same loader key revalidates in the background.
- Preloaded loader data counts fresh for 30 seconds; after navigation accepts it the standard `staleTime` applies.
- `gcTime` and the preload retention are 5 minutes.
- `pendingMs` decides when the pending component shows and `pendingMinMs` (500 ms default) stops a flash.
- Loaders for matched routes run in parallel; `beforeLoad` chains run in order from parent to child.
- `router.invalidate()` marks matching loader data stale and reloads active routes; `queryClient.invalidateQueries` does the same for Query data only.

Read the current pages before quoting a number.

## Symptom table

| Symptom | Likely causes | Evidence to gather |
| --- | --- | --- |
| Changing a search param does not reload data | the param is missing from `loaderDeps` | the loader reads `search` directly; `loaderDeps` lists fewer keys |
| Every unrelated param change refetches | `loaderDeps` returns the whole `search` object | read `loaderDeps` |
| Data fetched twice on first load | loader prefetch and a component query use different keys or options; or hydration with `staleTime: 0` refetches on mount | compare `queryKey` in loader and component; check Query `staleTime` and the hydration setup |
| Data fetched on hover and again on click | preload freshness and Query `staleTime` both short; or `defaultPreloadStaleTime` not 0 when Query owns freshness | request timing against the 30 second window |
| Mutation succeeded but the page shows old data | invalidated the wrong owner (Query versus Router) or a CDN served the old response | which cache the value comes from; `Cache-Control` and `Age` headers |
| Slow first paint with a spinner | a waterfall: child loader waits for parent data, a `beforeLoad` does slow work or a loader awaits secondary data | trace of request start times; which loader awaits what |
| SSR HTML has only a loading state | the loader did not await the critical query or the component reads a different key | view-source of the SSR response |
| One user sees another user's data | module-scope `QueryClient` on the server, `public` cache headers or an unscoped key | see [../tanstack-query/ssr-and-hydration.md](../tanstack-query/ssr-and-hydration.md) |
| Revisit shows old data for minutes | long `staleTime` or `gcTime` or `staleTime: Infinity` with no invalidation on the write path | route and Query options |

## Waterfalls

- Siblings load in parallel; parent then child chains serialise only through `beforeLoad` and through explicit awaits on parent data.
- A loader that calls `await parentData` then fetches blocks on it; start independent fetches first and await together.
- Await what decides the page's title, redirect or main content; stream the rest inside Suspense.
- A server function called from a loader adds a network hop on client navigations; batching two reads into one server function can remove a round trip.

## Search params as keys

- Treat validated search params as the cache key's variable part.
  Put each result-changing value in `loaderDeps` and in the Query key and nothing else.
- Normalise before keying: defaults applied, arrays sorted when order does not matter, whitespace trimmed.
  Two spellings of the same filter otherwise produce two cache entries and two fetches.
- Keep the router `validateSearch` and the server function validator in sync; a param the router accepts but the server rejects gives a confusing error page.

## Procedure

1. Reproduce with the network panel open and write down the request list for the three navigations: first load, client navigation and revisit.
2. Identify the owner of each value.
3. Compare the key or `loaderDeps` that should change with the one that does.
4. Check freshness settings of the owner and of any layer above it.
5. Change one setting, repeat the three navigations and compare the request lists.
6. Add a test that asserts the request count for the case (see the Start guide's description of its example tests for the style).

## When to ask first

Ask for the router and Query versions, whether Query or Router owns the data on the failing page, the SSR target and CDN rules and a request log for one failing navigation before suggesting freshness values.
Do not invent a `staleTime`; freshness is a product decision about how old the data may be.

## Failure modes

- Fixing a stale page by setting `staleTime: 0` everywhere, which turns a data bug into load.
- Calling `router.invalidate()` for data owned by Query.
- Debugging only in development, where the second render and the dev server hide production behaviour.
- Trusting the preload default as freshness for data that changes quickly.
