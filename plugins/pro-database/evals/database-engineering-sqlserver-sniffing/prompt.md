---
description: A SQL Server actual showplan excerpt with parameter sniffing and a tempting missing-index hint. database-engineering should fire, find that compiled and runtime parameter values differ with very different data volume and not just create the suggested index.
expected_outcome: The reply identifies parameter sniffing from ParameterCompiledValue against ParameterRuntimeValue, sets aside the missing index suggestion, asks for Query Store plan history and row distribution and gives options with costs.
tags: [skill:database-engineering]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

The procedure dbo.GetOpenInvoices (see invoices-proc.sql and showplan-excerpt.xml) is fine for most customers and takes 11 seconds for a few. A colleague says to just create the missing index SQL Server suggests. SQL Server 2019, compatibility level 150. What should we do?
