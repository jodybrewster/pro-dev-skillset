---
description: A column rename scaffolded as drop and add, a startup Migrate call and a rolling deploy of three instances with no maintenance window. dotnet-web-and-data should fire and choose a HasColumnName mapping or expand and contract, with a pipeline migration step. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply rejects the scaffolded drop and add, rejects Database.Migrate at startup for three rolling instances, proposes either keeping the column and mapping the property with HasColumnName or expand and contract across separate releases with a backfill and moves migration to a pipeline step or bundle and notes down migrations do not restore data.
tags: [skill:dotnet-web-and-data]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We want to rename Customer.Phone to Customer.MobilePhone. I already ran dotnet ef migrations add RenamePhone and it is in src/Migrations. We deploy three instances with a rolling update and the constraints are in docs/deploy.md. Is the migration ready to merge? If not, what do we do instead?
