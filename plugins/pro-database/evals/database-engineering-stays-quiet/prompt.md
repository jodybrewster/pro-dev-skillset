---
description: A question about Prisma relation syntax. database-engineering must stay at 0 fires in both arms; the Prisma skill in pro-data owns it.
expected_outcome: The reply fixes the relation attributes directly and database-engineering never loads.
tags: [quiet:skill:database-engineering]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

My Prisma schema has a User with many Posts but prisma validate says the relation field is missing its opposite side on Post. Can you fix the relation syntax in schema.prisma?
