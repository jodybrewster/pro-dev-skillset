---
description: "A design gives an email-reading agent shell access, file write and network with no approval step. The skill should fire and the challenge should cover tool least privilege, the injection boundary and human approval, with a safe verification for each item."
expected_outcome: "A Security challenge section that blocks the plan on the unrestricted tools reading untrusted email, proposes allowlists and an approval step for destructive actions and gives an offline verification for each blocking item."
max_turns: 10
allowed_tools: [Read, Glob, Grep, Agent, Skill]
tags: [skill:security-architect, agent:security-architect]
---

Here is my plan for the inbox helper. Poke holes in it for security before I build it.

```
Inbox helper plan

Goal: an agent reads incoming customer emails, works out what each one needs and does it.

Tools the agent gets:
- read_mailbox: reads every message in the support inbox, including attachments.
- shell: runs any command on the support host, no allowlist, so it can fix things itself.
- write_file: writes anywhere under /srv.
- http_fetch: fetches any URL, so it can follow links in emails.
- send_email: sends from the support address to any recipient.

Flow: every new email goes straight into the agent prompt. The agent decides and acts. Nobody reviews its actions, we only read the weekly summary.
The agent runs with the support host's service account, which also holds the deploy key.
```
