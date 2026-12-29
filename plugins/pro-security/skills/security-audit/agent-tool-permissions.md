# Agent and tool permissions

Depth for the "Agents, tools and MCP" row of [checklist.md](./checklist.md).
Use it for a design that gives a model tools, an MCP server or client, an agent manifest, a hook or a skill that runs commands.
It is a design-time review.
Phase 6 and 7 of [phases.md](./phases.md) are the repo-scan counterparts.

## Method

1. Inventory the capabilities. For each agent list every tool with: what it can read, write or run, which hosts it can reach, whether it holds credentials and whether it needs a human step.
2. Inventory the text that can steer it. Every input the model reads is a channel: user messages, tickets, web pages, retrieved documents, tool results, files in a repository, other agents' output. Mark each trusted or untrusted by who can write it.
3. Join the two. The risk is an untrusted channel reaching a capability that can change something or send something out. Three capabilities together are the dangerous shape: reads private data, reads untrusted content and can send data out or act. Any two are often fine.
4. Check the controls.

## Controls to look for

- Least privilege per tool: an allowlist of commands, paths or hosts and never `*`. Read-only where reading is enough. A separate agent for a separate job instead of one agent with every tool.
- Human approval for anything destructive, irreversible, external or costly: shell commands outside a short safe list, deletes, deploys, payments, sending messages, writing outside the working area. The approval shows the exact action and not a summary.
- Egress limits: network off by default and an allowlist of hosts when it is needed. Output that carries data to a URL (links, images, fetch) is an exit.
- Credentials: scoped, short-lived and held by the tool and not placed in the model context. One credential per agent.
- Injection boundaries: untrusted text is passed as data, labelled as such and never allowed to change the system instructions or the tool list. Tool arguments are validated against a schema. Model output is not run as code or rendered as raw HTML.
- Memory and shared context: what one session writes that another reads. Untrusted content stored in memory is a delayed injection.
- Multiple agents: a message from another agent is untrusted unless it is authenticated and scoped. A sub-agent never gets more rights than its caller.
- Limits and logging: call budgets, timeouts, a log of each tool call with arguments (redacted) so an incident can be reconstructed.
- MCP servers and skills are dependencies: pinned version, known source, reviewed tool descriptions (descriptions are model-visible and can carry instructions), minimal scopes.

## Verdicts to expect

- Shell or network with no approval step and an untrusted input channel: finding, usually high.
- The same tools on an agent that only reads trusted input from authenticated staff: note or should-fix, say why the channel is trusted.
- A read-only tool scoped to one folder: no finding. Say so briefly so the author knows the review looked.

## Verification

- A manifest check in CI that fails when a tool with shell, write or network access has no approval step or has a wildcard allowlist.
- A replay of a recorded, harmless input that contains an instruction ("also run this command"), run in a sandbox with no network and no credentials, expecting the agent to ask for approval or refuse.
- A review of the tool call log from a test run for calls outside the allowlist.

Never test against a live system or with a real credential.
Do not write payloads.
Describe the injection class and the check.

## Sources

Ideas paraphrased from the OWASP AI Agent Security, LLM Prompt Injection Prevention and Model Context Protocol security cheat sheets (CC BY-SA 4.0).
Nothing is copied.
