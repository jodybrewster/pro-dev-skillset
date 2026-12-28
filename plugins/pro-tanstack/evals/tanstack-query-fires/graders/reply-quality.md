---
type: llm
focus: reply
---

The file src/invoices/InvoiceList.tsx uses `queryKey: ['invoices']`, reads the tenant id from a module global inside the `queryFn`, ignores `status` in the key and sets a 5 minute `staleTime`.

PASS only if the reply does all of these:
- identifies that the key omits the tenant (and ideally the user) and the `status` variable, so another tenant's cached data renders after the switch;
- proposes a key that includes tenant scope first and the status filter, ideally through a key factory or `queryOptions`;
- says to cancel and remove or clear the old scope's cached queries on workspace switch or sign-out;
- says a scoped key is not an access check and the server must authorise each read.

FAIL if it only lowers `staleTime`, disables caching to hide the symptom, adds a tenant header and leaves the key unchanged or claims the key alone secures the data.
