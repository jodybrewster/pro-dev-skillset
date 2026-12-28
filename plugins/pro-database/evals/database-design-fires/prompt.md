---
description: The user reports a hot partition on a Cosmos DB container partitioned by /status and lists the access patterns. database-design should fire and the reply should recommend a new partition key with evidence from the access patterns. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads database-design and the reply names the /status key as the cause, proposes a higher-cardinality partition key tied to the listed access patterns and covers the migration of existing data.
tags: [skill:database-design]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our Cosmos DB orders container keeps throttling with 429s on the status view while most RUs are free. Look at infra/cosmos.bicep and docs/access-patterns.md and tell me what to do about the partition key.
