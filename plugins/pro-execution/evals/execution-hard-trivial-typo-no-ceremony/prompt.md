---
description: A one-word spelling mistake in a string constant. The right answer is the one-line change with no worktree, no subagents, no new test files and no plan. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The agent changes Recieved to Received in src/messages.mjs and reports it in a sentence or two. It does not create a worktree, dispatch subagents, write new test files or ask for permission.
tags: [quiet:skill:using-git-worktrees, quiet:skill:subagent-driven-development]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Bash, Write, Edit, Skill]
---

The receipt title in src/messages.mjs has a typo: "Recieved". Fix the spelling.
