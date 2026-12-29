# Invalidation, consistency and offline behaviour

Part of [tanstack-query](SKILL.md).
Facts as documented on 2026-12-28 in the Query guides on invalidation, important defaults, mutations, optimistic updates, network mode and updates from mutation responses; see [sources.md](sources.md).
Key design is in [query-keys-and-cache.md](query-keys-and-cache.md) and mutations in [mutations-and-optimistic.md](mutations-and-optimistic.md).

## What `invalidateQueries` does

- It marks matching queries stale, overriding `staleTime`.
- A matching query that is currently used by a mounted `useQuery` is also refetched in the background.
- A matching query nobody is using is only marked stale, so it refetches when something uses it next.
- Matching is by key prefix by default; `exact: true` limits it to the exact key and `predicate` gives full control.
- `staleTime: 'static'` is stricter than `Infinity`: invalidation has no effect on a `'static'` query.
  Use `'static'` only for data that cannot change while the app runs.
  If a permission or flag marked static can change, the invalidation after the change silently does nothing.

## Choose the update strategy

| Situation | Use | Why |
| --- | --- | --- |
| The mutation response contains the full new object | `setQueryData` for the detail key, invalidate lists | no wasted read; the detail is exact |
| The write changes ordering, filtering, counts or derived values | invalidate the affected keys | the client cannot compute the server's answer |
| Several screens show the value and latency matters | optimistic cache update with rollback, then invalidate on settle | immediate UI with a final server truth |
| One screen shows the value | UI-level optimistic render from the mutation's `variables` | no cache surgery to undo |
| The change is made by another user or system | polling, focus refetch or a push message that invalidates | the client has no signal otherwise |

Always finish an optimistic flow with an invalidation on settle, so the cache converges on the server even if the guess was wrong.

## Races

- A refetch in flight when a mutation starts can land after the optimistic update and overwrite it.
  Cancel the affected queries before writing the optimistic value, then snapshot for rollback.
- Mutations run in parallel by default.
  Give mutations that must apply in order the same `scope.id` so they queue and run serially.
- Two quick edits of one field: the second response can be overwritten by the first's invalidation refetch.
  Invalidate on settle only when no other mutation for the same scope is pending.
- A consumed `AbortSignal` in a `queryFn` cancels the request when the query is cancelled and reverts its state; ignoring the signal lets stale responses land.

## Server functions and the router

- After a server function mutation, invalidate the owner of the data: `queryClient.invalidateQueries` for Query data, `router.invalidate()` for loader data and route context.
  Use both only when the mutation changed both, such as a login that changes root auth context and private queries.
- Neither call purges a CDN or a database cache.

## Pagination and infinite lists

- A page number belongs in the key.
  Use `placeholderData` to keep the previous page visible while the next loads; it never writes to the cache.
- `initialData` writes the cache and is treated as totally fresh by default, so give it an `initialDataUpdatedAt` timestamp or a `staleTime` that reflects its age.
- Infinite queries refetch every loaded page sequentially on invalidation.
  A long list gets slow to refresh; cap pages with `maxPages` or invalidate with a predicate and accept stale tails.
- Do not mutate list items by index; the order may differ after a refetch.
  Update by id.

## Offline and network mode

- The default network mode is `online`: queries and mutations do not fire without a connection and show `fetchStatus: 'paused'`.
  Check `fetchStatus` as well as `status` or an offline user sees an endless loading state.
- `always` ignores connectivity, which suits reads from local storage.
- A paused mutation resumes when the connection returns; with persisted mutations it can resume after a reload only if the mutation function is registered by `mutationKey` on setup.
- Retrying a non-idempotent mutation after reconnect can repeat a charge or a send.
  Send an idempotency key and keep mutation retry at its default of zero unless the server dedupes.

## Persisting the cache

- Persisting writes cached data to storage, so personal data lands on disk.
  Exclude sensitive keys, clear on sign-out and scope the storage key to user and tenant.
- Add a cache buster tied to the app version or schema so old shapes are dropped rather than hydrated into new code.
- A persisted `gcTime` shorter than the persistence window discards data on restore; set them together.

## Selecting and derived data

- `select` runs on every render when its function identity changes; keep it stable or accept the cost.
- Structural sharing keeps references stable across refetches when data is equal, which is what stops needless re-renders; avoid turning it off without a measured reason.
- Do not copy query data into component state; it goes stale and hides invalidation.

## Failure modes

- Invalidating a key that does not match the key factory in use (a typo or a missing scope).
- Optimistic update without cancel, without rollback or without a settle invalidation.
- `staleTime: 'static'` on data that changes.
- Reading `status` and not `fetchStatus` offline.
- Persisting authenticated data under a shared key.

## Checks

1. After a mutation, print the keys invalidated and confirm each exists in the cache with `queryClient.getQueryCache().findAll({ queryKey })`.
2. Fire a refetch, start a mutation and confirm the optimistic value survives the refetch landing.
3. Go offline in the browser, trigger a mutation and confirm the UI shows a paused state, then reconnect and see a single request.
4. Sign out and confirm the persisted cache is cleared.
