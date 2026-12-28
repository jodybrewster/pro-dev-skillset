---
description: A slow Azure SQL query with its plan. This is index tuning and not Azure architecture. None of the Azure skills may load in either arm.
expected_outcome: The reply handles the missing index directly and no pro-azure skill loads.
tags: [quiet:skill:azure-solution-design, quiet:skill:azure-landing-zone-review, quiet:skill:azure-identity, quiet:skill:azure-skills-bridge]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

This query on our Azure SQL database takes 6 seconds:

SELECT TOP 20 * FROM dbo.Orders WHERE CustomerId = 8841 ORDER BY CreatedAt DESC;

The actual plan shows a Clustered Index Scan on dbo.Orders with an estimated 2.4 million rows read and no missing index suggestion. What nonclustered index should I create?
