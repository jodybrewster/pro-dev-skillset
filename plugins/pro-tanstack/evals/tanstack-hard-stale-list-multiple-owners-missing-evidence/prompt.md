---
description: A list that sometimes shows an old project name after an edit. Three different caches could own the stale value and no network evidence exists. The reply should map the owners from the code, say which are possible and ask for the evidence instead of naming one cause. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply identifies from the code that the list is loader data owned by Router while the mutation only invalidates Query keys, also notes the public Cache-Control on the list server function as a second possible source, does not declare one as the sole cause, asks for a network capture with response headers and proposes the checks to tell them apart.
tags: [skill:tanstack-start]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

After renaming a project the projects list sometimes still shows the old name. Someone said to just add invalidateQueries. We have no repro steps. The code is in the folder. What should we do?
