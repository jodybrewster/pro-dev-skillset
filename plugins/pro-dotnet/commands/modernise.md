---
description: Plan a .NET Framework to modern .NET port (assessment, System.Web, WCF, configuration, side-by-side with YARP) or run the C# review checklist over a pull request.
argument-hint: '[the solution to port, or the diff or pull request to review]'
---

Use the `dotnet-modernisation` skill on `$ARGUMENTS`.

For a port, read the solution first, list blockers with counts, compare in-place and incremental paths and give a rollback per step.
For a review, walk the checklist in order and report each finding with file and line, severity, the fix and the check that proves it.
Version-to-version upgrades, nullable migration and AOT go to the bridged upstream skills named in the skill when they are installed.
Name the assessment tool you used and its date, because tools in this area change.
