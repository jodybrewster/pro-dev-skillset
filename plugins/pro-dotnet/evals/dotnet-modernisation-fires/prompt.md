---
description: A .NET Framework 4.8 project using System.Web and WCF. dotnet-modernisation should fire and the reply should lay out a staged port with the blockers named from the files. Needs a scaffolded app - run with --scaffold.
expected_outcome: The Skill tool loads dotnet-modernisation and the reply names System.Web, the WCF service, packages.config and web.config as porting blockers and proposes an incremental path instead of one big rewrite.
tags: [skill:dotnet-modernisation]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We have this old .NET Framework 4.8 web app and want to get it onto current .NET. What would the port involve and where would you start?
