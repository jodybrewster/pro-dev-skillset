---
description: Cold start regressed in 4.12 and the team blames a new analytics SDK. The trace shows the SDK is cheap and a database migration on the main thread is the cost. mobile-architecture should fire and the reply should not recommend removing the SDK. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads mobile-architecture and the reply finds that MigrationRunner.runPending runs on the main thread in Application.onCreate for about 1.9 seconds while the Insights SDK init takes about 38 ms, says the SDK is not the cause, proposes moving or deferring the migration and a re-measure with a release build benchmark.
tags: [skill:mobile-architecture]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Cold start on our Android app went from about 1.4 seconds in 4.11 to about 3.2 seconds in 4.12. We added the Insights analytics SDK in 4.12 so I think we should rip it out. The trace is in docs/startup-trace.txt. Is that the right call?
