---
description: Review or fix Node.js service behaviour - floating promises, timeouts and cancellation, event loop blocking, streams, ESM and CommonJS packaging, graceful shutdown, configuration and logging.
argument-hint: '[the service, worker, package or failure symptom to look at]'
---

Use the `node-runtime` skill on `$ARGUMENTS`.

Read `package.json`, the entry point and the lifecycle code before proposing anything.
Find floating promises, calls without a deadline and missing shutdown handling first.
Ask at most four questions and mark any limit the person has not given as UNSET.
For types and validation use `/pro-typescript:model`.
For workspace layout use `/pro-typescript:monorepo`.
