---
description: The user asks for help setting up dependencies and typing for a repository that has a pyproject with no lock file and a mutable default argument. python-typing-and-packaging should fire and the reply should name the missing lock file and the mutable default with file evidence. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads python-typing-and-packaging and the reply reports the missing lock file in pyproject.toml and the mutable default argument in src/fernwood/jobs.py with a proof command for each.
tags: [skill:python-typing-and-packaging]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our fernwood package has been breaking in CI because installs differ between machines. Also mypy passes on code that obviously fails at runtime. Can you look at how we handle dependencies and typing and tell me what to change?
