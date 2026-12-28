---
description: Adjacent-domain case. A question about choosing a composite index for a slow query. None of the three platform skills may fire in either arm and the reply should treat it as database work.
expected_outcome: No pro-platform skill loads. The reply answers the index question or points to database engineering and does not turn it into a platform review.
tags: [quiet:skill:infrastructure-and-delivery, quiet:skill:reliability-and-observability, quiet:skill:finops]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

This query is slow on our orders table: select * from orders where customer_id = ? and status = ? order by created_at desc limit 20. Which composite index would you try and how do I check it helps?
