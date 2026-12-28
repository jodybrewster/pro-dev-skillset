---
name: tanstack-query
description: Use for TanStack Query (React Query v5) work - "query key", "queryKey", "staleTime", "gcTime", "invalidateQueries", "useMutation", "optimistic update", "useSuspenseQuery", "dehydrate", "HydrationBoundary", "prefetchQuery", "QueryClient per request", "cache leaks between users or tenants", "retry policy", "testing a hook that uses useQuery". Covers key design with tenant and user scope, freshness, invalidation, optimistic rollback, dependent and parallel queries, SSR hydration, retries and tests. No upstream Intent skill exists for Query, so this is the reference. Not for Start server functions or routing (tanstack-start), a library choice (tanstack-choose), Next.js App Router fetch caching (next-best-practices in pro-nextjs) or a Vue, Svelte or Pinia store question.
---

# tanstack-query

TanStack Query owns server state in the client: fetching, caching, freshness and mutation side effects.
This skill covers the mistakes that cost a team a week: wrong cache keys, leaks across tenants, stale lists after a write, a rollback that never runs and a client shared between requests.
Current major as documented on 2026-12-28: v5 (`@tanstack/react-query` 5.109.0 on npm).
Check the installed version before quoting an option name.

## When to use and when to stay quiet

Use it when code calls `useQuery`, `useMutation`, `QueryClient` or `queryOptions`, or when the task is about stale data, refetch storms or cross-user cache leaks.
A one-line "what does staleTime do" question gets a one-line answer.
A CSS change, a Vue or Pinia question or a Python question needs none of this.
Next.js `fetch` caching and Cache Components belong to `next-best-practices` and `next-skills-bridge` in pro-nextjs.
Server functions, loaders and auth belong to `tanstack-start`.

## Evidence collection

1. Read the repo: `package.json` for the Query version and framework, the file that creates the `QueryClient`, the key definitions and where `useMutation` calls `invalidateQueries`.
2. Find the identity model: what scopes data (tenant, organisation, user, role) and where the id comes from.
3. Note where the client is created: module scope, a provider component or per request on the server.
4. Ask at most four questions, only for what files cannot say: how fresh each kind of data must be, whether one browser session can switch tenant or user, whether mutations can be repeated safely and which framework renders on the server.

## Decision criteria

- A key lists every input that changes the result ([query-keys-and-cache.md](query-keys-and-cache.md)).
  Tenant and user scope go first so one call can drop everything a person saw.
- Data fetched for one identity must carry that identity in its key.
  The key is not an access check: the server still authorises every read.
- Set `staleTime` per kind of data on purpose.
  Default is 0 (always stale), `gcTime` is 5 minutes after the last observer leaves, as documented on 2026-12-28.
- After a write, invalidate the owner of the data by prefix, or write the server response into the cache when it returns the full resource.
- Optimistic updates need `cancelQueries`, a snapshot, a rollback in `onError` and an `invalidateQueries` in `onSettled` ([mutations-and-optimistic.md](mutations-and-optimistic.md)).
  Prefer the `variables` approach when only one place shows the pending value.
- Retry reads on network and 5xx errors and never on 4xx.
  Never retry a non-idempotent mutation unless the request carries an idempotency key.
- On the server create the client per request ([ssr-and-hydration.md](ssr-and-hydration.md)).
- Tests get a fresh client with retries off ([testing.md](testing.md)).

## Worked example

Fictional app Ledgerleaf shows invoices per tenant.
The finding: `useQuery({ queryKey: ['invoices'], queryFn: () => api.invoices() })` and a tenant switcher that only changes a header.
After the switch the old tenant's invoices render from cache for up to the stale window and a refetch overwrites them a moment later.

Fix:

```tsx
export const invoiceKeys = {
  all: (scope: Scope) => [scope.tenantId, scope.userId, 'invoices'] as const,
  list: (scope: Scope, filters: InvoiceFilters) =>
    [...invoiceKeys.all(scope), 'list', filters] as const,
  detail: (scope: Scope, id: string) =>
    [...invoiceKeys.all(scope), 'detail', id] as const,
}

export const invoiceListOptions = (scope: Scope, filters: InvoiceFilters) =>
  queryOptions({
    queryKey: invoiceKeys.list(scope, filters),
    queryFn: ({ signal }) => api.invoices(filters, { signal }),
    staleTime: 30_000,
  })
```

On sign-out or tenant switch call `queryClient.cancelQueries()` then `queryClient.clear()` (or `removeQueries` for the old scope) before the new session renders.
The server must also check that the caller belongs to the tenant, whatever the key says.

## Difficult case

A list screen applies an optimistic add while a background refetch of the same list is in flight and a second mutation starts.
`cancelQueries` stops the refetch from overwriting the optimistic row.
With two mutations pending, the second snapshot already contains the first optimistic row, so restoring a snapshot after the first fails can erase or resurrect the wrong rows.
Either invalidate instead of restoring when `queryClient.isMutating({ mutationKey })` is above one, or show pending rows from `useMutationState` and leave the cache alone.

## Deeper references

- What invalidation does, choosing between `setQueryData` and invalidate, races, scopes, paged lists, offline and persisted caches: [invalidation-and-consistency.md](invalidation-and-consistency.md).

## Failure modes to avoid

- A key that omits a variable the `queryFn` reads.
- Tenant or user id read inside `queryFn` from a global while the key lacks it.
- A module-level `QueryClient` on a server that renders for many users.
- `staleTime: Infinity` used to hide refetches instead of choosing a window.
- `invalidateQueries()` with no filter after every mutation.
- `onError` rollback without `cancelQueries` first.
- `retry: 3` on a POST that creates a charge.
- Copying query results into `useState` so the cache and the screen disagree.
- Asserting on `isLoading` in tests without a fresh client per test.

## Verification

- Each `queryFn` input appears in its key.
- Switching tenant or user shows no data from the previous identity, checked in a test or by hand with two accounts.
- A failed mutation leaves the list as before and a successful one leaves it equal to the server.
- Server rendering uses one client per request; two concurrent requests with different cookies return different HTML.
- The test suite passes with a fresh client per test and `retry: false`.

## Output

Findings or changes with `file:line`, the reason each key or option was chosen and the commands run.
Mark any freshness window the person did not give as UNSET and say what you assumed.
Sources: [sources.md](sources.md).
