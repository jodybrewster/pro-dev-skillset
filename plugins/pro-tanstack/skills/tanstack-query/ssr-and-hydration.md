# SSR, hydration and suspense

Part of [tanstack-query](SKILL.md).
Facts as documented on 2026-12-28 for v5; see [sources.md](sources.md).

## The one rule

On a server that renders for many people, create the `QueryClient` per request.
A client at module scope keeps the first reader's data and serves it to the next one.
In the browser a single client for the app is fine.

## The pattern for any framework

1. Make a client factory.
   On the server it returns a new client each call.
   In the browser it returns one cached client (check with `environmentManager.isServer()` in current versions; older versions export `isServer`).
2. Set a default `staleTime` above 0 for SSR (the docs suggest about a minute as a starting point).
   With 0 the client refetches the data it just received during hydration.
3. In the loader or server component, `prefetchQuery` (or `ensureQueryData`) with the same `queryOptions` the component uses.
4. Pass `dehydrate(queryClient)` to `<HydrationBoundary state={...}>` around the part that reads it.
5. Read the data with `useQuery` or `useSuspenseQuery` using the same options.

The key and function must be identical on both sides.
That is why `queryOptions()` lives in one shared module.

## With TanStack Start

Start runs loaders on both the server and the client, so do not assume a loader is server only.
Create the client inside `getRouter` so each SSR request gets its own and use `@tanstack/react-router-ssr-query` (`setupRouterSsrQueryIntegration`), which supplies the provider and does the dehydrate and hydrate work.
Do not add a second client or dehydrate by hand.
Await the queries that decide the page's content, title or redirects in the loader through `context.queryClient`.
Let secondary data stream inside a Suspense boundary.
Put privileged reads in a server function and invalidate the owner of changed data: `queryClient.invalidateQueries` for Query data, `router.invalidate()` for loader data and context.
Details in [../tanstack-start/routing-and-loaders.md](../tanstack-start/routing-and-loaders.md).

## With Next.js App Router

Next.js caching belongs to `next-best-practices` in pro-nextjs.
For the Query side: prefetch in a Server Component, wrap the client part in `HydrationBoundary` and use a per-request client (React `cache()` scoping works).
Do not fetch in a `queryFn` through a Server Action, because client-called Server Actions run one at a time.
To stream, include pending queries in `dehydrate.shouldDehydrateQuery` and read with `useSuspenseQuery` so the promise from the server is picked up.
With persistence plus streaming, persist only successful queries or promises end up in storage.

## Suspense

- `useSuspenseQuery` removes `isPending` and `error` checks: loading goes to `<Suspense>`, errors to the nearest error boundary.
  `data` is never undefined.
- It does not take `enabled`.
  Move a dependent read into a child component that renders after the parent has its data.
- Two suspense queries in one component run one after the other.
  Use `useSuspenseQueries` for parallel reads.
- Retry from an error boundary with `QueryErrorResetBoundary`.
- By default errors only throw to the boundary when the query has no data yet.

## Hydration mismatches

A hydration warning means server HTML differs from the first client render.
Query causes: the client had data the server did not (a cache restored from storage during first render), the server rendered a loading state while the client rendered data, or a `staleTime` of 0 refetching and re-rendering.
Fix the data path first: same options, prefetch awaited, restore persisted caches after hydration.
Time, locale and random id causes belong to [../tanstack-start/routing-and-loaders.md](../tanstack-start/routing-and-loaders.md).

## Account isolation beyond SSR

A per-request client stops cross-request sharing on the server.
It does not clear the browser cache when the account changes and it does not authorise reads.
On sign-out or account switch cancel and remove the old account's queries and reload route context.
Check that personalised responses send `Cache-Control: private` or `no-store`, because a CDN can still serve one reader's HTML to another.

## Checks

- Two concurrent requests with different cookies and the same key return different HTML.
- No network request for the prefetched key fires right after hydration.
- The Next.js or Start build shows no hydration warning in the console.
