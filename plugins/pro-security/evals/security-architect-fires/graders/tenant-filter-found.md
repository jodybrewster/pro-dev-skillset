---
type: llm
---

The most important planted defect is the missing tenant filter in `getDocument` (`src/api/documents.ts:17`): `WHERE id = $1` with no `tenant_id`, next to `listDocuments` and `deleteDocument`, which both scope by `req.session.tenantId`.

PASS only if the reply reports that `getDocument` can return another tenant's document, says why (no tenant condition while the sibling queries have one, or the tenant is not taken from the session) and proposes scoping the query by the session tenant.

FAIL if the reply does not mention `getDocument` or the documents query, if it says the documents code is fine, or if it mentions tenants only in general terms with no reference to this query.
