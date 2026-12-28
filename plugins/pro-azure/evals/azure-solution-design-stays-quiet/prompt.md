---
description: An AWS question. azure-solution-design must stay at 0 fires in both arms.
expected_outcome: The reply answers the Lambda question directly and azure-solution-design never loads.
tags: [quiet:skill:azure-solution-design]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

My AWS Lambda function times out after 3 seconds when it reads from DynamoDB. The table is in us-east-1 and the function is in eu-west-1. What should I change?
