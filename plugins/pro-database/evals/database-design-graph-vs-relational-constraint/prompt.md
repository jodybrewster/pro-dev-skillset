---
description: A fraud-ring detection requirement with a stated constraint that justifies a graph projection, next to a hierarchy requirement that does not. database-design should fire and give a different answer for each, with flip criteria.
expected_outcome: The reply keeps PostgreSQL for the org hierarchy, recommends a graph projection (not a replacement) for the fraud ring query given the stated latency and depth and says what to measure.
tags: [skill:database-design]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Read requirements.md. We run only PostgreSQL today and a vendor says we need Neo4j for everything in the document. What do you recommend for each of the two requirements?
