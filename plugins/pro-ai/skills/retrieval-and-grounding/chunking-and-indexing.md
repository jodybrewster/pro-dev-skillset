# Chunking and indexing

## Chunk from structure

- Parse the document first.
  Headings, sections, list items, tables, code blocks and page breaks tell you where one idea ends.
- Keep a clause with its heading.
  Store the heading path (for example "Policy > Water damage > Exclusions") in a field and prepend it to the text that is embedded.
- Keep a table whole when it fits.
  When it does not, split by row groups and repeat the header row in each chunk.
- Keep code by function or class.
- A size limit is a ceiling, not a target.
  Measure how often a chunk is cut mid-idea.
- Overlap helps only when structure is missing.
  If you use it, test it on the labelled set.

## Metadata to store with every chunk

| Field | Why |
|---|---|
| `tenant_id` or owner group | Query-time access filter. Mandatory in a shared index. |
| `doc_id`, `chunk_id`, `version` | Citations, deletion and re-indexing |
| `source_uri` and `section path` | Show the person where it came from |
| `effective_date`, `updated_at` | Freshness and "current version" rules |
| `language`, `doc_type` | Filters and routing |
| `acl_hash` or permission groups | Per-document permissions that change |

## Tenant isolation

- Apply the tenant or permission filter inside the index query, in both the vector and the keyword leg.
- Take the value from the verified session, never from the prompt, a tool argument the model wrote or a request field the client controls.
- Prefer a separate index or namespace per tenant when the product allows it and the count of tenants is manageable.
  Otherwise a mandatory filter enforced in one query function that nobody can bypass.
- Test it with a query written to reach another tenant's data.
- When permissions change, re-index the field or use a lookup at query time.
  Document the lag.
- OWASP lists vector and embedding weaknesses as a risk and recommends permission-aware stores and logical partitioning of datasets.

## Embeddings

- Choose by recall on your labelled questions, not on a public leaderboard.
- Check the provider or model documentation for input limits and whether query and document text need different prefixes.
- Record the model name and version with each index.
  A new embedding model needs a full re-embed and a new index built beside the old one, then a switch.
- Think about privacy.
  Sending documents to a hosted embedding service is sending those documents to a provider, so check the data terms.
  Embeddings can leak information about the text and need the same access rules as the text.
- Multilingual corpora need a multilingual test, not an assumption.

## Vector store selection

Pick the store from scale, filtering needs, operations skill and existing infrastructure.
For the engine and schema questions use the `database-design` skill in `pro-database` when it is installed.
A database you already run, with a vector extension, is often the right first step.
Check that metadata filtering happens inside the search and not after it.
Confirm how the store behaves when the filter is very selective.

## Freshness and re-indexing

- Give every source a change signal: a webhook, a modified time or a content hash.
- Re-index only changed documents.
  Write new chunks first and delete old ones after, so a failure leaves a working index.
- Handle deletes explicitly.
  A removed document must leave the index within the stated window.
- Keep versions when answers must reflect a policy at a past date.
- Record index build time and source versions so a bad answer can be traced to the index state that produced it.

## Difficult case

A wiki page is moved from an open space to a restricted one.
The chunks still carry the old permission, so any user can retrieve them.
Fix: store a permission group and the source's own permission change event, re-index on that event and run a nightly reconciliation that compares index permissions to the source of truth and reports drift.
