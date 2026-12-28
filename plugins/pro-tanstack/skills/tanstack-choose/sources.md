# Sources - tanstack-choose

Checked 2026-12-28 with `curl -sL` (raw Markdown from the TanStack repositories) and `npm view`.

- TanStack Start overview, including "Should I use TanStack Start or just TanStack Router?" and the stable note: https://tanstack.com/start/latest/docs/framework/react/overview
- TanStack DB overview, naming the 1.0 RC migration guide: https://tanstack.com/db/latest/docs/overview
- TanStack Table client-side vs server-side guide: https://tanstack.com/table/latest/docs/guide/client-side-vs-server-side
- TanStack Virtual introduction: https://tanstack.com/virtual/latest/docs/introduction
- TanStack Form validation guide: https://tanstack.com/form/latest/docs/framework/react/guides/validation
- npm versions on that date (`npm view <package> version`): `@tanstack/react-query` 5.109.0, `@tanstack/react-router` 1.172.1, `@tanstack/react-start` 1.170.3, `@tanstack/react-form` 1.33.6, `@tanstack/react-table` 9.3.8, `@tanstack/react-virtual` 3.15.5 and `@tanstack/db` 1.0.0-rc.1.10 (the `latest` tag points at a release candidate).

The decision table is this plugin's judgement.
Nothing in it is a benchmark or a limit; the TanStack docs say a few thousand table rows are often fine on the client and give no threshold for Virtual, so none is stated here.
