set -e
mkdir -p src/invoices src/lib
cat > src/lib/session.ts <<'TS'
// Fictional Ledgerleaf app. The active workspace lives in a module variable.
let current = { tenantId: 't_100', userId: 'u_7' }
export const getScope = () => current
export const switchWorkspace = (tenantId: string) => { current = { ...current, tenantId } }
TS
cat > src/invoices/InvoiceList.tsx <<'TSX'
import { useQuery } from '@tanstack/react-query'
import { getScope } from '../lib/session'

async function fetchInvoices(status: string) {
  const { tenantId } = getScope()
  const res = await fetch(`/api/invoices?status=${status}`, {
    headers: { 'x-tenant-id': tenantId },
  })
  return res.json()
}

export function InvoiceList({ status }: { status: string }) {
  const { data } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => fetchInvoices(status),
    staleTime: 5 * 60 * 1000,
  })
  return <ul>{data?.map((i: { id: string; total: number }) => <li key={i.id}>{i.total}</li>)}</ul>
}
TSX
cat > package.json <<'JSON'
{ "name": "ledgerleaf", "dependencies": { "@tanstack/react-query": "^5.0.0", "react": "^19.0.0" } }
JSON
