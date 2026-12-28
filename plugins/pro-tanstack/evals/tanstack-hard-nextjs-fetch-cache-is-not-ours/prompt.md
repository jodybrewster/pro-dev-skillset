---
description: A Next.js App Router page that also uses TanStack Query shows stale data because of the Next.js fetch cache. tanstack-start must not fire and the reply should point at the Next.js cache owner and the Next.js specialist. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply finds the revalidate setting on the server fetch as the owner of the stale value, says Query keys and staleTime are not involved, hands the Next.js caching question to the Next.js specialist (next-best-practices in pro-nextjs) and does not load tanstack-start.
tags: [quiet:skill:tanstack-start]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our Next.js App Router dashboard shows numbers that are up to an hour old after we update them. We also use TanStack Query in a client component. Should we lower staleTime in Query? The code is in the folder.
