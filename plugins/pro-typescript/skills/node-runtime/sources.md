# Sources

Fetched with `curl -sL` and read for facts; the prose in this skill is original.

- https://nodejs.org/api/cli.html - checked 2026-12-28. Used for the `--unhandled-rejections` modes and the default of `throw`.
- https://nodejs.org/api/modules.html - checked 2026-12-28. Used for the conditions under which `require()` can load an ES module.
- https://nodejs.org/api/packages.html - checked 2026-12-28. Used for `exports`, `type` and the dual package hazard.
- https://nodejs.org/api/stream.html - checked 2026-12-28. Used for backpressure and the `drain` event.
- https://www.typescriptlang.org/tsconfig/ - checked 2026-12-28. Used for `module` and `moduleResolution`.

Runtime behaviour changes between Node versions; check current documentation for the version in `engines`.
Platform stop grace periods, logger and OpenTelemetry setup steps were not fetched and are marked as check-current-documentation in the text.
