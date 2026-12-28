# Mutations, optimistic updates and retry policy

Part of [tanstack-query](SKILL.md).
Facts as documented on 2026-12-28 for v5; see [sources.md](sources.md).

## Mutation basics

- `useMutation({ mutationFn, onSuccess, onError, onSettled })`.
  Callbacks run in the order `onMutate`, then `onSuccess` or `onError`, then `onSettled`.
- Mutations are not retried by default.
  Add `retry` only when the request is idempotent.
- Give related mutations a `mutationKey` so `useMutationState` and `isMutating` can find them.
- Return the invalidation promise from the callback.
  The mutation then stays in `pending` until fresh data arrives and the button state stays honest.

## Two ways to be optimistic

### Via the UI (preferred when one place shows it)

Read `variables` and `isPending` from the mutation and render a temporary row.
No cache edit means no rollback code: when the mutation fails the row disappears, or stays with a retry button because `variables` survive the error.
If the mutation lives in another component, `useMutationState({ filters: { mutationKey, status: 'pending' }, select: (m) => m.state.variables })` reads it.

### Via the cache (when several places must update)

```tsx
useMutation({
  mutationFn: updateInvoice,
  onMutate: async (next) => {
    const key = invoiceKeys.detail(scope, next.id)
    await queryClient.cancelQueries({ queryKey: key })
    const previous = queryClient.getQueryData(key)
    queryClient.setQueryData(key, next)
    return { key, previous }
  },
  onError: (_err, _next, ctx) => {
    if (ctx) queryClient.setQueryData(ctx.key, ctx.previous)
  },
  onSettled: (_data, _err, next) =>
    queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(scope, next.id) }),
})
```

Rules:

1. `cancelQueries` first, so a refetch already in flight cannot overwrite the optimistic value.
2. Snapshot before writing and return the snapshot from `onMutate`.
3. Restore in `onError` from the returned context.
4. Invalidate in `onSettled` so the cache ends equal to the server whether the call failed or not.
5. Scope the key, as in [query-keys-and-cache.md](query-keys-and-cache.md).
6. When two mutations on the same data can overlap, invalidate instead of restoring a snapshot.

Do not optimistically update anything the server may refuse for business reasons the client cannot predict (payments, stock, permissions).
Show a pending state instead.

## Error and retry policy

Default behaviour as documented: failed queries retry 3 times with exponential backoff (1 second doubling up to 30 seconds) and on the server retries default to 0.

A policy that works for most apps:

```tsx
const retry = (failureCount: number, error: unknown) => {
  const status = (error as { status?: number }).status
  if (status && status >= 400 && status < 500) return false
  return failureCount < 2
}
```

- No retry on 4xx: the same request will fail the same way and 401 or 403 needs a redirect or a token refresh instead.
- Retry network errors and 5xx a few times with backoff.
- Make the `queryFn` throw an error that carries `status`.
  `fetch` does not throw on a 404 or 500, so check `res.ok`.
- Mutations: no retry unless the endpoint is idempotent by design or the request sends an idempotency key the server honours.
  A retried "create charge" without one can charge twice.
- Global error handling goes in `QueryCache({ onError })` and `MutationCache({ onError })`, once, for toasts and logging.
  Do not log tokens or response bodies that hold personal data.
- With `useSuspenseQuery`, errors go to the nearest error boundary.
  Wrap it in `QueryErrorResetBoundary` so "try again" actually refetches.

## Cancellation

Pass the `signal` from the `queryFn` argument to `fetch` so unmounting or `cancelQueries` aborts the request.
A mutation cannot be cancelled this way, which is one more reason to keep mutations idempotent.

## Checks

- Trigger a failing mutation in a test: the list equals its state before the click.
- Trigger a 404 in a test: exactly one request is made.
- Trigger two quick mutations: the final cache equals the server.
