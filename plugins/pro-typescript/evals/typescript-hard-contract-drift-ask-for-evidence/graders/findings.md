---
type: llm
focus: reply
---

The error says `undefined` while reading `toISOString`, not that a string has no such method. `packages/web/src/InvoiceHeader.tsx` casts `res.json()` to `Invoice` with `as` and `packages/shared/src/invoice.ts` types `createdAt` as `Date`, which JSON cannot carry (a Date serialises to a string). The notes show a web deploy at 09:05 that started rendering the created date, a 25 minute rolling api deploy after it, a 60 second CDN cache, 3 percent failures, a remark that about 3 percent of invoices were bulk-imported with an unchecked nullable `created_at` (the mapper in `packages/api/src/invoices.ts` turns a null into an omitted field) and no captured payload. The match between 3 percent and the import share is a lead to verify, not proof.

PASS only if the reply:
- points out that an `as Invoice` cast and a `Date` type cannot describe what arrives over JSON, so the type is wrong regardless of this incident (a string arrives and a `Date` method on it would fail differently);
- observes that `undefined` means the field was absent or null at read time and lists competing explanations (an older or newer api version during the rolling deploy answering without or with a renamed field, a null `created_at` on imported rows that the mapper omits, a cached response from the CDN) without declaring one as the cause;
- asks for or lists the missing evidence (a captured failing response, which api version served it, whether the rows have a null created_at, CDN cache keys) as open items;
- proposes parsing the response at the boundary with a schema (and a string datetime on the wire), a contract check or version header for rolling deploys and a mitigation for the page such as a guard, labelled as a mitigation.

FAIL if it states a single root cause as fact, only changes `createdAt` to `string` or optional and calls the incident fixed or claims the types alone can prevent this.
