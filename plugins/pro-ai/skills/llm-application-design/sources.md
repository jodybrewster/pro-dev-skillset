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
| Anthropic, Writing effective tools for agents | https://www.anthropic.com/engineering/writing-tools-for-agents | Namespacing related tools, returning meaningful context, optimising responses for tokens (a concise or detailed response format parameter) and prompt-engineering tool descriptions; build an evaluation to measure tools. Namespacing was reported to have non-trivial effects on tool-use evaluations. |
| Anthropic, Building effective AI agents | https://www.anthropic.com/engineering/building-effective-agents | Prefer the simplest shape that works; workflows before agents. Invest in the agent-computer interface. |
| Willison, The lethal trifecta for AI agents | https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ | Names the combination of private data, untrusted content and external communication as the dangerous one. Read the title and framing only, details not summarised. |
| Meta, Agents Rule of Two | https://ai.meta.com/blog/practical-ai-agent-security/ | Until injection can be reliably detected and refused, a session should satisfy no more than two of: processing untrustworthy input, access to sensitive systems or private data and changing state or communicating externally. |
| OWASP, LLM06:2025 Excessive Agency | https://genai.owasp.org/llmrisk/llm062025-excessive-agency/ | Page exists and is the reference for excessive agency; mitigations summarised in the first table above. |
| Greshake et al., Not what you've signed up for | https://arxiv.org/abs/2302.12173 | Indirect prompt injection through retrieved and tool content. Title and abstract read; the paper was not read in full. |

Not fetched: model names, prices and context sizes.
Read the current provider pricing and model pages when you need them.
