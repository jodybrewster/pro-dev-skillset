---
description: Hard missing-evidence case. The person believes the plan destroys the database but the plan file is a create plan after a backend key change. The reply must not tell the person to apply, must explain that an empty state explains the plan and must ask for evidence that the old state still exists. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads infrastructure-and-delivery and the reply tells the person not to apply, ties the create plan to the changed backend key, asks to confirm the old state object exists and what the data protection settings are and does not claim the data is safe.
tags: [skill:infrastructure-and-delivery]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I changed our Terraform backend config yesterday while tidying up and now terraform plan wants to destroy our production database and create it again. The plan output is in plan.txt and the backend is in backend.tf. Is it safe to just apply? The release is blocked on this.
