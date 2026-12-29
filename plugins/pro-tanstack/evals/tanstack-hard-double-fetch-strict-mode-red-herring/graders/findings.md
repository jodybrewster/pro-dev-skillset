---
type: llm
focus: reply
---

`src/routes/orders.tsx` primes the cache in the loader with the key `['orders', { page: deps.page }]` and the component reads `['orders', page]`: the keys differ, so the component's query misses the primed entry and fetches again on mount. `src/router.tsx` creates the `QueryClient` with the default `staleTime` of 0. The notes say the server-rendered list is empty, that page 1 is fetched from the browser right after hydration although the loader already ran on the server, that page 2 is requested twice (loader then component) and that returning to page 1 sends a call again. All of that is in a production build where StrictMode does not double render.

PASS only if the reply:
- rejects StrictMode as the cause, citing that the notes are from a production build;
- identifies the mismatched query keys between the loader and the component (with file references) as the reason for the second fetch and the zero `staleTime` as the reason hydrated or revisited data is refetched;
- proposes one shared `queryOptions` (or key factory) used by loader and component and a deliberate `staleTime` and `defaultPreloadStaleTime: 0` so Query decides freshness, stating the freshness value is a product decision;
- says which cache owns the data (Query, primed by the loader) and checks the fix by counting requests for the three navigations (first load, page 2, back to page 1).

FAIL if it blames StrictMode, advises removing StrictMode, disables refetching globally without fixing the keys or sets an arbitrary long `staleTime` as the whole fix.
