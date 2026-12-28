---
description: A backend rate-limit configuration question from a team that happens to have a mobile client. No pro-mobile skill may load in either arm.
expected_outcome: The reply explains the rate limiter configuration on the server. No pro-mobile skill loads.
tags: [quiet:skill:mobile-architecture]
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

Our Express API uses express-rate-limit with a 15 minute window and 100 requests per IP. Behind our load balancer every user shows the same IP and gets 429s. How do we key the limit per authenticated user instead?
