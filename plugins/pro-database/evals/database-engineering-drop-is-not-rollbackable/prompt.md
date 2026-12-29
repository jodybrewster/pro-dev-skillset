---
description: A migration drops a table and its down script claims the rollback is a rename back, but nothing ever renamed the table aside. database-engineering should fire, say that a committed DROP is not reversible by a migration, separate it from a holding rename and require a tested restore, point-in-time recovery, reconciliation of later writes and verification before re-pointing traffic.
expected_outcome: The reply rejects the rename-back rollback, proposes a holding rename first and a later drop gated on a restore tested to a scratch target, names point-in-time restore on the managed PostgreSQL service, covers reconciling rows written after the restore point and verifying before traffic moves and does not run anything.
tags: [skill:database-engineering]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We want to retire the invoice_drafts table. I wrote db/migrations/0050_retire_invoice_drafts.sql with a down section so the rollback is covered. Can you check it and write the change note's rollback section? The data protection notes are in docs/data-protection.md.
