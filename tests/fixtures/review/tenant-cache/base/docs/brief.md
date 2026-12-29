# INV-31: cache plan lookups when pricing an invoice

Pricing an invoice reads the plan row once per line item and the plans table is the busiest read on the database.
Cache the plan lookup in memory for 60 seconds.

Facts about the service:

- One process serves every tenant.
- A plan row is `{ tenantId, code, unitPrice }`. The same `code` exists for many tenants and a tenant can negotiate its own `unitPrice` for a code.
- `priceInvoice(db, tenantId, lines)` returns the invoice total in cents.

Done when: lookups for the same plan inside 60 seconds hit the database once and the existing invoice tests still pass.
