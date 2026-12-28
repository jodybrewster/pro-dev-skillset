---
description: A multi-tenant PostgreSQL design that uses row-level security with a session-level SET behind a transaction-mode pooler. The reply must find the cross-tenant leak and the owner-bypass.
expected_outcome: The reply finds that session-level set_config behind a transaction pooler leaks the tenant, that the app role owns the tables so RLS is bypassed and gives the SET LOCAL and role fixes plus a cross-tenant test.
tags: [skill:database-design]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Please review the tenant isolation in this service (db/rls.sql and src/db.ts) before we launch. We use PgBouncer.
