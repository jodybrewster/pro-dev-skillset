# Sources

Checked 2026-12-28.
Pages were fetched with `curl -sL` and summarised in our own words.

| Source | URL | What was taken |
|---|---|---|
| OWASP, LLM08:2025 Vector and Embedding Weaknesses | https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/ | Mitigations include fine-grained, permission-aware vector stores, logical partitioning of datasets, validation of knowledge sources, classification of combined data and detailed logs of retrieval activity. |
| OWASP, LLM01:2025 Prompt Injection | https://genai.owasp.org/llmrisk/llm01-prompt-injection/ | Injected text can affect the model whether or not a person can read it. Mitigations include constraining behaviour, validating output formats and filtering input and output. No known method fully prevents it. |
| OWASP, Top 10 for LLM Applications 2026 | https://genai.owasp.org/top-10-for-llm-applications-2026/ | Vector and embedding weaknesses remain on the 2026 list. Numbering differs from 2025, so refer to risks by name. |
| Provider structured output docs | see `../llm-application-design/sources.md` | Schema-valid output is not proof of correct content, which applies to citation objects. |
| Liu et al., Lost in the Middle | https://arxiv.org/abs/2307.03172 | The abstract reports that model performance can drop when the relevant information sits in the middle of a long input. Test your own model before acting on it. |
| Thakur et al., BEIR | https://arxiv.org/abs/2104.08663 | A heterogeneous retrieval benchmark whose abstract reports that lexical BM25 is a robust baseline and that no single approach wins everywhere. Used to justify testing a lexical leg. Figures not taken. |

Not fetched: embedding model names, dimensions, prices and vector store feature lists.
Read each vendor's current documentation when choosing.
Techniques named in this skill, such as reciprocal rank fusion and BM25, are general knowledge and were not copied from a source.
