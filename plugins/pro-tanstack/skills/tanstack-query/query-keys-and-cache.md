# Query keys and cache

Part of [tanstack-query](SKILL.md).
Facts as documented on 2026-12-28 for v5; see [sources.md](sources.md).

## Keys are dependencies

A query key is the cache address and the dependency list of the `queryFn`.
Every value the function reads that can change belongs in the key.
Keys hash deterministically: object key order does not matter and array order does.
Keys must be JSON-serialisable and must never hold secrets or tokens.

## Hierarchy with scope first

Order the key from the widest scope to the narrowest:

```
[tenantId, userId, 'invoices']                    all invoices this person can see
[tenantId, userId, 'invoices', 'list', filters]   one filtered list
[tenantId, userId, 'invoices', 'detail', id]      one invoice
```

Prefix matching then gives one handle per question:

- Invalidate after a write: `invalidateQueries({ queryKey: [tenantId, userId, 'invoices'] })` refreshes lists and details together.
- Drop one identity: `removeQueries({ queryKey: [tenantId, userId] })`.
- Drop everything: `queryClient.clear()` on sign-out.

Put a key factory in one module so no call site writes a literal key.
Use `queryOptions()` so the key and the function travel together and a loader and a component share one definition.

## Why tenant and user scope matter

The cache is per `QueryClient` and in a browser that is per tab and survives route changes.
A key without the tenant lets tenant B's screen read tenant A's data after a switch until a refetch replaces it.
A key without the user does the same across logout and login.
Scoped keys fix wrong reads from the cache.
They do not authorise anything: the server checks the tenant and user on every request.
Also clear the cache on sign-out, because inactive data stays for `gcTime` and a persisted cache stays on disk.
Where the scope is implied by a cookie, still put its id in the key so two sessions cannot collide.

## staleTime and gcTime

| Option | Meaning | Default as documented |
| --- | --- | --- |
| `staleTime` | how long data counts as fresh and is read without a refetch | 0, always stale |
| `gcTime` | how long an unused query stays in memory | 5 minutes |

- Stale data still renders at once and refetches in the background on mount, window focus and reconnect.
- `staleTime: Infinity` stops staleness refetches but `invalidateQueries` still works.
  `staleTime: 'static'` blocks even that and fits data that cannot change while the app runs.
- `gcTime` shorter than `staleTime` throws fresh data away.
  On a server a finite `gcTime` needs `queryClient.clear()` after use or timers keep the process alive.
- Choose `staleTime` per data kind: seconds for balances and inventory, minutes for profile, long for reference tables.
  If the person has not said how fresh a screen must be, mark it UNSET and propose a value.

## Invalidation

- `invalidateQueries({ queryKey })` marks matches stale and refetches the ones with active observers.
- Return the promise from `onSuccess` or `onSettled` so the mutation stays pending until the refetch ends.
- Be exact: a prefix for a family, `exact: true` for one entry, a predicate when keys do not nest.
- `setQueryData` writes a response straight into the cache when the server returns the whole resource.
  Invalidate the lists that contain it.

## Dependent and parallel queries

- Dependent: gate the second query with `enabled: !!userId`.
  Include `userId` in its key.
  The fetch waterfall is a cost; if the server can return both in one call, do that instead.
- Parallel with a fixed count: several `useQuery` calls run together.
- Parallel with a dynamic count: `useQueries`.
- With suspense use `useSuspenseQueries`, because a second `useSuspenseQuery` waits behind the first.

## Checks

- Search for `queryKey: [` literals outside the factory.
- Search for tenant or user ids read from a global inside a `queryFn`.
- Switch accounts in two browser profiles and confirm no row from the first appears in the second.
