# Sources

Checked 2026-12-28.
Pages were fetched with `curl -sL` and summarised in our own words.

| Source | URL | What was taken |
|---|---|---|
| OWASP, Top 10 for LLM Applications 2025 | https://genai.owasp.org/llm-top-10/ | Risk names used for the adversarial and guardrail lists: prompt injection, sensitive information disclosure, excessive agency, system prompt leakage, vector and embedding weaknesses, misinformation, unbounded consumption and improper output handling. |
| OWASP, Top 10 for LLM Applications 2026 | https://genai.owasp.org/top-10-for-llm-applications-2026/ | The 2026 list adds hidden context exposure and renumbers the others. Refer to risks by name. |
| OWASP, LLM01:2025 Prompt Injection | https://genai.owasp.org/llmrisk/llm01-prompt-injection/ | Suggests adversarial testing and attack simulation as ongoing practice, output format validation and input and output filtering. States that fool-proof prevention is unclear. |
| Provider structured output and tool use docs | see `../llm-application-design/sources.md` | Refusals, truncated responses and schema-valid but wrong content must be handled in code and counted in monitoring. |

Not fetched: provider pricing, rate limit and caching rules, tracing product documentation.
Read them directly when estimating cost or choosing a tool. Date the figures.
Judge calibration, noise measurement and regression gating are general engineering practice and were not copied from a source.
