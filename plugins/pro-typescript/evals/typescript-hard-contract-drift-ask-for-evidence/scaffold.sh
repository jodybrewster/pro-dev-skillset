set -e
mkdir -p notes packages/shared/src packages/api/src packages/web/src
cat > notes/incident.txt <<'TXT'
Sentry: TypeError: Cannot read properties of undefined (reading 'toISOString') at InvoiceHeader.tsx:14
Frequency: 3 percent of invoice page loads since 09:10 yesterday. Not reproducible locally or on staging.
Deploys yesterday: web 09:05 (rolling), api 09:40 (rolling, took 25 minutes). No release notes for api.
No sample of the failing response was captured. The CDN caches GET /invoices/:id for 60 seconds.
The web deploy at 09:05 added the created date to the invoice header (it showed only the id before).
Support remark: about 3 percent of invoices were bulk-imported from the old billing system in 2023. The invoices.created_at column is nullable and nobody has checked whether the import filled it.
TXT
cat > packages/shared/src/invoice.ts <<'TS'
export interface Invoice {
  id: string
  total: number
  createdAt: Date
  paidAt?: Date
}
TS
cat > packages/api/src/invoices.ts <<'TS'
import type { Invoice } from '@acme/shared'
export async function getInvoice(db: Db, id: string): Promise<Invoice> {
  const row = await db.one('select id, total, created_at, paid_at from invoices where id = $1', [id])
  return { id: row.id, total: Number(row.total), createdAt: row.created_at ?? undefined, paidAt: row.paid_at ?? undefined }
}
// route handler: res.json(await getInvoice(db, req.params.id))
TS
cat > packages/web/src/InvoiceHeader.tsx <<'TSX'
import type { Invoice } from '@acme/shared'
export function InvoiceHeader({ invoice }: { invoice: Invoice }) {
  return <h1>{invoice.id} - {invoice.createdAt.toISOString()}</h1>
}
// invoice comes from: const invoice = (await res.json()) as Invoice
TSX
