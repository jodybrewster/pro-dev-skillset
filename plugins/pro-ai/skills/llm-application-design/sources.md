# Sources

Checked 2026-12-28.
Pages were fetched with `curl -sL` and summarised in our own words.
Vendor behaviour changes often, so re-check before relying on a detail.

| Source | URL | What was taken |
|---|---|---|
| OpenAI, structured outputs guide | https://platform.openai.com/docs/guides/structured-outputs (redirected to developers.openai.com) | Structured outputs constrain non-refusal output to a supplied JSON Schema. The application still handles refusals and incomplete responses and validates business rules the schema cannot express. An unsupported schema in strict mode returns an error. |
| OpenAI, function calling guide | https://platform.openai.com/docs/guides/function-calling | Strict mode for tool parameters needs `additionalProperties: false`. A tool choice setting can let the model decide, require a call, force one function or restrict to an allowed set. Parallel calls can be disabled. |
| Anthropic, tool use overview | https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview (redirected to platform.claude.com) | Client tools run in the application and the model returns a tool-use block. Parallel tool use can be disabled through the tool choice setting. |
| Anthropic, structured outputs | https://docs.claude.com/en/docs/build-with-claude/structured-outputs | Schema-constrained output and strict tool use share one grammar pipeline. The schema is compiled before the model runs, which can add latency for a large schema. A schema subset and complexity limits apply. |
| Google, Gemini function calling | https://ai.google.dev/gemini-api/docs/function-calling (redirected to aistudio.google.com) | Function calling modes include auto, any, none and validated. The model can call several functions in one turn. |
| Google, Gemini structured output | https://ai.google.dev/gemini-api/docs/structured-output | A schema subset is supported. Some combining keywords are ignored or treated differently. Schema-valid output can still be semantically wrong. |
| OWASP, Top 10 for LLM Applications 2025 | https://genai.owasp.org/llm-top-10/ and the pages for prompt injection, excessive agency and vector and embedding weaknesses | Mitigations for prompt injection include constraining behaviour, validating output formats and filtering. Mitigations for excessive agency include minimising extensions, minimising their functionality and avoiding open-ended extensions. |
| OWASP, Top 10 for LLM Applications 2026 | https://genai.owasp.org/top-10-for-llm-applications-2026/ | A 2026 list exists and numbers the risks differently from the 2025 list. Refer to risks by name. |

Not fetched: model names, prices and context sizes.
Read the current provider pricing and model pages when you need them.
