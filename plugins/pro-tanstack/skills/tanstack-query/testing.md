# Testing Query code

Part of [tanstack-query](SKILL.md).
Facts as documented on 2026-12-28 for v5; see [sources.md](sources.md).

## A fresh client for every test

Build the `QueryClient` inside the test or a helper that runs per test, never at module scope.
A shared client keeps cache entries between tests, so a later test passes or fails because of an earlier one and parallel tests interfere.

```tsx
export function createTestClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
}

export function wrapperFor(client: QueryClient) {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}
```

- `retry: false` in the defaults.
  With the default 3 retries and backoff an error test times out.
  A query that sets its own `retry` still wins over the default, so check the hook for explicit values.
- Under Jest, set `gcTime: Infinity` only if the runner complains it did not exit and the code sets its own `gcTime`.
- Assert on `error` and `isError` in the result for an expected failure.

## Hooks

Use `renderHook` from React Testing Library with the wrapper, then `waitFor` the status:

```tsx
const client = createTestClient()
const { result } = renderHook(() => useInvoices(scope), { wrapper: wrapperFor(client) })
await waitFor(() => expect(result.current.isSuccess).toBe(true))
expect(result.current.data).toEqual(expected)
```

## Network

- Mock the network, not the hook: Mock Service Worker or `nock` return real responses, so the key, the function and the error handling all run.
- Mock at the HTTP boundary and assert the request: path, query string, headers and the tenant header.
- For infinite queries return a page based on the request's `page` parameter and use `fetchNextPage`.

## Tests worth having

| Behaviour | Test |
| --- | --- |
| Key completeness | change one input, expect a new request; keep inputs, expect none |
| Tenant isolation | render with tenant A, switch to B, assert no A data and a request carrying B |
| Sign-out | call the sign-out path, assert `queryClient.getQueryCache().getAll()` is empty |
| Optimistic rollback | make the server fail, assert the cache equals the snapshot |
| Retry policy | 404 gives one request, 503 gives the configured count |
| Mutation not retried | failing POST gives exactly one request |
| SSR | render twice with two clients and two cookies, assert separate HTML |

## Seeding the cache

For component tests that do not care about fetching, call `client.setQueryData(key, data)` before render.
Set a `staleTime` so it is not refetched immediately.
Use the key factory, never a literal key, so the test breaks when a key changes.

## Avoid

- A shared module-level client.
- `await new Promise(r => setTimeout(r, 100))` instead of `waitFor`.
- Mocking `useQuery` itself: it tests nothing about caching.
- Fake timers without advancing them past `staleTime` or retry delays.
