# Routing, loaders, search params and SSR

Part of [tanstack-start](SKILL.md).
Facts as documented on 2026-12-28; see [sources.md](sources.md).

## Loaders

- A `loader` is isomorphic.
  It runs on the server for a first request and in the browser on client navigation, so it must not touch secrets or server-only modules directly.
  Call a server function from it.
- `beforeLoad` runs before the loader and before child routes' `beforeLoad`.
  Throwing there stops the children loading.
  Use it for redirects and for putting context (a query client, a session summary) on the route.
- Router's own loader cache: `staleTime` defaults to 0 (stale at once, revalidated in the background on re-entry), preloaded data counts fresh for 30 seconds and `gcTime` is 5 minutes, as documented.
  Check current documentation before relying on a default.

## With TanStack Query

When the app already uses Query, let Query own the data and let the loader prime it:

1. Create the `QueryClient` in `getRouter`, one per SSR request and put it in router context.
2. Use `@tanstack/react-router-ssr-query` (`setupRouterSsrQueryIntegration`) for dehydration and hydration; add no second provider.
3. Share `queryOptions` between loader and component.
   The loader awaits `context.queryClient.query(options)` (or `ensureQueryData`) for data the first paint needs.
4. Set `defaultPreloadStaleTime: 0` so Query decides whether a preload fetches.
5. Mutations: invalidate Query keys for Query data and call `router.invalidate()` only when loader data or route context also changed.
6. Await what decides the page's content, title or redirects.
   Let secondary data stream inside `<Suspense>`.
7. Put search values that change the result in both `loaderDeps` and the query key.

Details on keys and hydration: [../tanstack-query/ssr-and-hydration.md](../tanstack-query/ssr-and-hydration.md).

## Search params as state

URL state is shareable and survives reload, so use it for filters, sort order, page and tabs.

```tsx
const Search = z.object({
  page: z.number().int().min(1).catch(1),
  sort: z.enum(['newest', 'oldest']).catch('newest'),
  q: z.string().max(100).optional(),
})

export const Route = createFileRoute('/invoices')({
  validateSearch: Search,
  loaderDeps: ({ search }) => ({ page: search.page, sort: search.sort, q: search.q }),
  loader: ({ deps }) => fetchInvoices({ data: deps }),
})
```

- `validateSearch` receives parsed but unvalidated JSON: always validate and give a fallback so a hand-edited URL does not crash the page.
- The Zod v3 adapter needs `fallback()` and `zodValidator()`; with Zod v4 pass the schema directly, as documented.
- List in `loaderDeps` only what the loader reads.
  Passing the whole `search` object refetches when unrelated params change.
- Search params are user input.
  Validate again in the server function that receives them.
- Keep secrets, tokens and personal data out of the URL.

## Selective SSR and static output

- `ssr: true` (default), `ssr: false` and `ssr: 'data-only'` choose per route whether the server renders the component, runs loaders only or skips both.
  `defaultSsr` in `createStart` changes the default.
- Use `ssr: false` for a route that needs browser-only APIs and accept the empty first paint.
- Prerendering generates static HTML at build time for routes that do not depend on the request.
  Do not prerender personalised pages.

## Hydration mismatches

Server HTML differs from the first client render.
Common causes: `Date.now()`, `Intl` with a different locale or time zone, `Math.random()`, `window` checks, feature flags and user preferences read only on the client.
Fixes:

1. Make both sides compute the same value: send locale and time zone from a cookie or the `Accept-Language` header and format with those.
2. Render a stable placeholder on the server and update after mount with `useHydrated()`.
3. Wrap genuinely client-only content in `<ClientOnly fallback={...}>`.
4. Do not suppress the warning with `suppressHydrationWarning` on large subtrees to hide a real mismatch.

## Errors and not found

Throw `notFound()` for missing data so the not-found boundary renders and the status is right.
Give routes an `errorComponent` and a pending component.
Never show raw server error messages to the reader.

## Checks

- Edit the URL by hand with a bad `page`: the page falls back and renders.
- Navigate by link and load the same URL directly: the same data appears.
- No hydration warning in the browser console on a production build.
