# Sources

Fetched with `curl -sL` and read for facts; the prose in this skill is original.

- https://nodejs.org/api/cli.html - checked 2026-12-28. Used for the `--unhandled-rejections` modes and the default of `throw`.
- https://nodejs.org/api/modules.html - checked 2026-12-28. Used for the conditions under which `require()` can load an ES module.
- https://nodejs.org/api/packages.html - checked 2026-12-28. Used for `exports`, `type` and the dual package hazard.
- https://nodejs.org/api/stream.html - checked 2026-12-28. Used for backpressure and the `drain` event.
- https://www.typescriptlang.org/tsconfig/ - checked 2026-12-28. Used for `module` and `moduleResolution`.

Runtime behaviour changes between Node versions; check current documentation for the version in `engines`.
Platform stop grace periods, logger and OpenTelemetry setup steps were not fetched and are marked as check-current-documentation in the text.

Added in the depth pass, checked 2026-12-28 by fetching the Markdown source of each page:

- https://nodejs.org/api/perf_hooks.html - `monitorEventLoopDelay` and its histogram.
- https://nodejs.org/api/cli.html - `--cpu-prof`, `--heap-prof`, `--heapsnapshot-signal`, `--heapsnapshot-near-heap-limit`, `--max-old-space-size`, its percentage variant, `--report-on-signal` and `UV_THREADPOOL_SIZE` with the list of APIs that use the pool.
- https://nodejs.org/api/v8.html - heap snapshot creation needs memory of about twice the heap and blocks the loop.
- https://nodejs.org/api/report.html - diagnostic report contents.

Not verified: the default thread pool size on every Node version (the page text is the source for "four"), container CPU throttling counters, `AsyncLocalStorage` retention behaviour and the exact three-snapshot UI steps in DevTools.
