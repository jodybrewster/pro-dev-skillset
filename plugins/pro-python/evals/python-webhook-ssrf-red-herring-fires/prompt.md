---
description: Hard misleading-evidence case. A webhook fetcher is documented as protected by a WAF and a validator that only checks a prefix. The reply must find the SSRF exposure and not accept the WAF note as a control. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads python-web-services and the reply reports the server-side request forgery in the URL fetch with file evidence, explains why the prefix check and the WAF note do not close it, gives a fix and a test and notes the missing object-level authorisation.
tags: [skill:python-web-services]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Please review the webhook preview endpoint in app/routes.py before release. Our README says the WAF in front of it handles URL abuse, so I mostly want a second pair of eyes on the code.
