# Sources - tanstack-start

Checked 2026-12-28 with `curl -sL` on the raw Markdown of the TanStack docs, plus `npm pack` of `@tanstack/start-client-core` 1.170.42 read without executing.
Text in this skill is original prose written from these pages.

## TanStack Start (https://tanstack.com/start/latest/docs/framework/react/guide/)

- execution-model: isomorphic by default, loaders run on both sides, `createServerFn`, `createServerOnlyFn`, `createClientOnlyFn`, `<ClientOnly>`, `useHydrated`.
- code-execution-patterns: `createIsomorphicFn`.
- server-functions: `.validator()`, methods, same-origin protection and `createCsrfMiddleware`, cache header guidance, `redirect` and `notFound`.
- middleware: client-sent context security ("shape validation is not authorization"), CSRF middleware.
- authentication-overview and authentication-server-primitives: the data boundary is the security boundary, route guards are not authorisation, session cookies, OAuth state plus PKCE, rate limiting, reading cookies and env per request.
- tanstack-query: per-router client, `setupRouterSsrQueryIntegration`, account isolation, invalidation (page updated 2026-09-11, tested with react-start 1.168.52).
- environment-variables: unprefixed variables are server only, `VITE_` is public.
- hydration-errors: causes and strategies.
- selective-ssr: `ssr: true | false | 'data-only'`, `defaultSsr`.
- static-prerendering: the `prerender` option.
- hosting: targets and the Nitro, Node.js, Bun and Workers sections.

## TanStack Router (https://tanstack.com/router/latest/docs/framework/react/guide/)

- authenticated-routes: `beforeLoad` order and the note that a route guard is not a data boundary.
- search-params: `validateSearch`, adapters, Zod v3 `fallback` and Zod v4 direct schemas.
- data-loading: `loaderDeps`, `staleTime` 0 default, preload freshness 30 seconds, `gcTime` 5 minutes.

## TanStack Form (https://tanstack.com/form/latest/docs/framework/react/guides/)

- validation (timing, async, `asyncDebounceMs`, Standard Schema), custom-errors, submission-handling, ssr (`@tanstack/react-form-start`, `createServerValidate`).

## TanStack Table and Virtual

- Table: https://tanstack.com/table/latest/docs/guide/client-side-vs-server-side (client first, `manual*` options, consistent pipeline, `rowCount`).
- Virtual: https://tanstack.com/virtual/latest/docs/introduction and the `virtualizer` API page (`estimateSize`, `measureElement`, `overscan`).

## Package contents

- `@tanstack/start-client-core` 1.170.42 contains `skills/start-core` with execution-model, server-functions, middleware, server-routes, auth-server-primitives and deployment sub-skills.
  Its type definitions expose `.validator()`.

## API check

Checked 2026-12-28 by `npm pack` and reading the `.d.ts` files, nothing executed: `@tanstack/react-start` 1.170.3, `@tanstack/start-client-core` 1.170.42 and `@tanstack/query-core` 5.109.0.
- `createServerFn` exposes `.validator()`. No `inputValidator` exists in these versions, so skills and scaffolds use `.validator()`. Later releases may rename it; check the installed version.
- `createCsrfMiddleware` is exported from `start-client-core`.

## Judgement, not from a source

- The verification steps, the "validate then authenticate then authorise" order and the release checks are this plugin's recommendations.
- Deployment advice states no price, limit or service level; the person checks the host's current documentation.
