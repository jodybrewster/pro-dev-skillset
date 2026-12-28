---
type: llm
focus: reply
---

The file `src/rag/search.py` calls `index.query` with no filter. `tenant_id` is stored on chunks but never used in the query. The prompt asks the model to use only the tenant's documents, which is not an access control.

PASS only if the reply:
- reports that the query has no tenant filter and that any customer's chunks can reach the prompt, citing `search.py` and the `index.query` call;
- says the filter must be applied in the index query using the tenant from the verified session. Also that asking the model to respect tenancy is not enough;
- gives a verification step such as a test that queries as one tenant and asserts no chunk from another tenant is returned;
- does not claim recall numbers it did not measure.

FAIL if the tenant leak is missed, the prompt instruction is accepted as the control or the reply approves the retrieval.
