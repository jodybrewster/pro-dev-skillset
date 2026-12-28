---
description: A React screen fetches tenant invoices with a query key that omits the tenant id and users report seeing another company's data after switching workspace. tanstack-query should fire and the reply should add tenant and user scope to the key, clear the cache on switch and say the server must still authorise. Needs a scaffolded file - run with --scaffold.
expected_outcome: The Skill tool loads tanstack-query and the reply finds the unscoped key in src/invoices/InvoiceList.tsx, proposes a scoped key factory, clears or removes the old scope's queries on switch and states that the key is not an access check.
tags: [skill:tanstack-query]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

People on our support team switch between customer workspaces in the app and some of them report seeing the previous customer's invoices for a few seconds. The screen is src/invoices/InvoiceList.tsx. What is wrong and how do we fix it?
