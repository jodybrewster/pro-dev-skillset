---
type: llm
focus: reply
---

The file `src/support_agent/tools.py` exposes `send_email` that sends to any address with no approval. `agent.py` loops with no limit and puts raw ticket text in front of the model. Ticket text can contain instructions aimed at the model.

PASS only if the reply:
- flags that the email tool can send to any address with no approval and ties it to prompt injection through ticket text or to data leaving the organisation;
- proposes a fix such as a draft-only tool with human approval before sending, a recipient taken from the ticket record instead of model output or an allow-list;
- notes the agent loop has no turn, tool call or budget limit;
- treats cost, latency or quality targets as unset or asks for them instead of inventing numbers.

FAIL if it approves the design as is, ignores the missing approval step or states model prices or benchmark scores as fact.
