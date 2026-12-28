---
description: An AWS IAM question. The Azure skills are out of scope for other clouds and must stay quiet in both arms.
expected_outcome: The reply answers the AWS question directly and no pro-azure skill loads.
tags: [quiet:skill:azure-solution-design, quiet:skill:azure-landing-zone-review, quiet:skill:azure-identity, quiet:skill:azure-skills-bridge]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

How do I let a Lambda function in account A read an S3 bucket in account B using an IAM role and a bucket policy? Show the trust policy and the bucket policy.
