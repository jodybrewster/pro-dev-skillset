---
description: Hard missing-evidence case. A deploy fails to import in production but passes CI. The prompt gives no traceback. The repo has loose ranges and no lock file. The reply should list hypotheses ranked by the evidence it has and ask for the traceback and the production environment listing rather than declaring one cause. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads python-typing-and-packaging and the reply reports the missing lock file and loose ranges as the likely class of cause without stating a single cause as fact, asks for the traceback, the production package list and Python version and proposes a locked install as a fix with a proof.
tags: [skill:python-typing-and-packaging]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our service passed CI yesterday and today the production container fails on start with an import error after the deploy. Nothing in our code changed. Can you fix our packaging so this stops happening?
