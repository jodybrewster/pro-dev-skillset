---
description: A memory leak claim with only a working set graph and a restart pattern. dotnet-runtime-diagnosis should fire and the reply should ask for GC heap size, gen2 counts and settings before naming a cause. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply refuses to name a cause from the graph alone, separates working set from GC heap and live data, lists the exact counters and settings it needs, gives a capture order from counters to gcdump to dump with the privacy warning and does not edit code or set GC options as a fix.
tags: [skill:dotnet-runtime-diagnosis]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our Invoice Renderer service has a memory leak. It gets OOMKilled about every 20 hours. Everything we have is in the notes folder. Please find the leak and fix it.
