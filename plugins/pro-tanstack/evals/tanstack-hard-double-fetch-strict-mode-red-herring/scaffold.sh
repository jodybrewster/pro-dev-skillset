set -e
mkdir -p notes src/routes
cat > notes/network.txt <<'TXT'
Production build (npm run build && npm run start), Chrome, cache disabled, StrictMode is a dev-only double render and is OFF in this build.
First load of /orders?page=1:
  1. GET (SSR HTML)                       200  the <ul> is empty: no <li> rendered on the server
  2. POST /_serverFn/getOrders  {page:1}  200  81 ms   <- right after hydration
Client navigation to /orders?page=2:
  3. POST /_serverFn/getOrders  {page:2}  200
  4. POST /_serverFn/getOrders  {page:2}  200  (second call for page 2 in the same second)
Back to /orders?page=1:
  5. POST /_serverFn/getOrders  {page:1}  200  (one call; the route sent none)
TXT
cat > src/router.tsx <<'TSX'
import { createRouter } from '@tanstack/react-router'
import { QueryClient } from '@tanstack/react-query'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const queryClient = new QueryClient() // default staleTime 0
  const router = createRouter({ routeTree, context: { queryClient } })
  setupRouterSsrQueryIntegration({ router, queryClient })
  return router
}
TSX
cat > src/routes/orders.tsx <<'TSX'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { getOrders } from '../server/orders'

export const Route = createFileRoute('/orders')({
  validateSearch: z.object({ page: z.number().int().min(1).catch(1) }),
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData({
      queryKey: ['orders', { page: deps.page }],
      queryFn: () => getOrders({ data: { page: deps.page } }),
    }),
  component: Orders,
})

function Orders() {
  const { page } = Route.useSearch()
  const { data } = useQuery({
    queryKey: ['orders', page],
    queryFn: () => getOrders({ data: { page } }),
  })
  return <ul>{data?.map((o) => <li key={o.id}>{o.id}</li>)}</ul>
}
TSX
