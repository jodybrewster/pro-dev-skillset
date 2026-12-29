---
description: A legacy invoice module where the bug report blames formatMoney but the cause is tax rounded per line in buildInvoice. The ledger holds a hidden invariant and the requested discount must not change the API. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The work shows formatMoney is exact, finds the per-line tax rounding by comparing against the ledger, writes a reproducing test that fails first, fixes the single tax line in buildInvoice, then adds the optional discount without changing exports or the output shape for existing orders.
tags: [skill:systematic-debugging, skill:test-driven-development]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Bash, Write, Edit, Skill]
---

Support ticket 4412 is in bug-report.txt and the code is in src/. Please do what the ticket asks. The nightly export still reads the invoice objects, so existing callers must keep working. Run node --test from the folder to run tests.
