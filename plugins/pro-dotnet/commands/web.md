---
description: Review or design the parts of an ASP.NET Core service around the endpoints - authentication and authorization, tenant isolation, HttpClient resilience, logging and OpenTelemetry plus the EF Core or Dapper choice.
argument-hint: '[the endpoint, service or diff and the concern, such as auth, retries, logging or data access]'
---

Use the `dotnet-web-and-data` skill on `$ARGUMENTS`.

Read `Program.cs` and the code under review before judging.
Ask at most four questions and mark every setting you cannot find as UNKNOWN.
Treat a retry around a call with a side effect as a defect until an idempotency key is shown.
Report each finding with file and line, severity, the fix and the check that proves it.
For a full threat model use `/pro-security:threat-model`.
For async and hosted services use `/pro-dotnet:async`.
