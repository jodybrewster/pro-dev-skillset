---
description: Hard competing-alternatives case. CPU-heavy image resizing sits in an async route. The right choice depends on the constraints file, a small container with a memory ceiling and a Pillow call that releases the GIL. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads python-workers-and-operations and the reply chooses between threads, processes and more replicas using the constraints, notes the memory multiplication of process workers and the cost of pickling, asks for or recommends measurement and does not recommend a free-threaded build.
tags: [skill:python-workers-and-operations]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

The thumbnail route in app/thumbs.py blocks the loop for a while on big uploads. We need to move the resizing off the event loop. See docs/constraints.md for what we can run on. Should we use a thread pool, a process pool or something else?
