---
name: tanstack-start
description: Use for TanStack Start and TanStack Router app work - "createServerFn", "server function", "beforeLoad", "route loader", "loaderDeps", "validateSearch", "search params as state", "hydration mismatch", "createServerOnlyFn", "start middleware", "deploy TanStack Start", plus focused notes on TanStack Form validation and server errors and on Table and Virtual for large lists. Covers the execution model, validating every server function input, auth that holds when a route guard is bypassed, loaders with Query, SSR and deployment targets. Complements the Intent skills shipped in the packages (tanstack-intent-bridge). Not for Query cache design (tanstack-query), choosing a library (tanstack-choose), Next.js App Router work (next-best-practices in pro-nextjs) or a plain CSS change.
---

# tanstack-start

Start is a full-stack framework on top of TanStack Router.
The costly mistakes are about where code runs and who is allowed to call it.
Current versions as documented on 2026-12-28: `@tanstack/react-start` 1.x and `@tanstack/react-router` 1.x (check the installed versions).
When `node_modules/@tanstack/start-client-core/skills` exists, also load the shipped skill for the installed version ([tanstack-intent-bridge](../tanstack-intent-bridge/SKILL.md)) and prefer it for exact API names.

## When to use and when to stay quiet

Use it when code defines server functions, route loaders, `beforeLoad` guards or search-param schemas, when SSR output differs from the client, or when the app is being deployed.
A question about one hook signature, a CSS change or a repo that uses no TanStack package needs none of it.
Query cache design is `tanstack-query`.
Library selection is `tanstack-choose`.
Next.js App Router work belongs to pro-nextjs.

## Evidence collection

1. Read `package.json`, `vite.config.ts`, `src/router.tsx`, `src/start.ts` (if present) and the route tree files that the task touches.
2. List every `createServerFn` and mark for each: method, the validator, the identity check and what it reads or writes.
3. Find how identity is established (session cookie, token, auth provider) and where `beforeLoad` uses it.
4. Note the deployment target the person named, or mark it UNSET.
5. Ask at most four questions: who must be allowed to call each function, the hosting target, whether pages are personalised and whether JavaScript-off forms matter.

## Decision criteria

- Code is isomorphic by default.
  Loaders run on the server during SSR and in the browser during client navigation, so a loader never holds a secret.
  Privileged work goes in `createServerFn` or `createServerOnlyFn` ([server-functions-and-auth.md](server-functions-and-auth.md)).
- A server function is a public endpoint.
  Validate its input with a schema, authenticate in the handler, authorise against the resource and take identity from the session, never from the payload.
- A `beforeLoad` guard is UX and navigation.
  It does not protect data, because the function can be called without the route.
- Loaders return data the page needs for first paint.
  With Query, share `queryOptions` between loader and component ([routing-and-loaders.md](routing-and-loaders.md)).
- Search params are validated state with defaults: declare `validateSearch`, then list what the loader reads in `loaderDeps`.
- Personalised responses are `private` or `no-store`.
- Pick the deployment target from the person's constraints and read that target's current guide ([deployment.md](deployment.md)).
- Form, Table and Virtual follow [form-table-virtual.md](form-table-virtual.md).

## Worked example

Fictional app Quillon is a note-taking app on TanStack Start.
It has a server route `/api/webhooks/billing` that parses the JSON body and sets the account's plan from it.
The route reads `process.env.BILLING_SECRET` at module scope and replies only after a slow database write.

Problems: anyone can post a body that upgrades any account because nothing proves the sender, a server route has no validator so the body shape is unchecked, a redelivered event applies twice and the env read happens once at build or boot instead of per request.

Fix:

```tsx
export const Route = createFileRoute('/api/webhooks/billing')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.BILLING_SECRET // read inside the handler
        const raw = await request.text()
        if (!verifySignature(raw, request.headers.get('signature'), secret)) return new Response(null, { status: 401 })
        const event = EventSchema.parse(JSON.parse(raw))
        if (await alreadyProcessed(event.id)) return new Response(null, { status: 200 })
        await enqueuePlanChange(event) // do the slow write off the request
        return new Response(null, { status: 202 })
      },
    },
  },
})
```

Verify the signature over the raw body before parsing, validate the parsed shape, store the event id so a replay is ignored and return quickly.
Test with a bad signature, a replayed event and a body of the wrong shape.
The route shape follows the Start server routes guide; check it against the installed version before copying.

## Difficult case

A dashboard is protected by a layout route `_authenticated`.
Its loader fetches `/api/orders` with `fetch` and an `orders.functions.ts` server function also exists.
The loader runs in the browser during client navigation and calls the endpoint and the server function over the network (the server function handler itself runs on the server). The endpoint trusts a `userId` query parameter.
The guard never runs for a direct call to the endpoint.
Move the read behind a server function that derives the user from the session, delete the parameter and test it with no cookie.
Add the resource check as well: a signed-in user can still request another user's order id.

## Deeper references

- Middleware order, request versus function middleware, client-sent context and server routes: [middleware-and-server-routes.md](middleware-and-server-routes.md).
- Stale, duplicated or slow data across loaders, preloads, Query and HTTP caches, with a symptom table and procedure: [loader-and-cache-diagnosis.md](loader-and-cache-diagnosis.md).

## Failure modes to avoid

- Reading a secret in a loader or a component.
- Trusting `userId`, `tenantId` or `role` from the request body or a search param.
- A guard in `beforeLoad` as the only protection.
- A TypeScript type used as validation.
- `Cache-Control: public` on a response that depends on the cookie.
- Module-scope `QueryClient` or module-scope reads of `process.env` on edge runtimes.
- `Date.now()`, locale or random ids in first render, which cause hydration mismatches.
- A module-level server singleton that stores per-request state.

## Verification

- Call each server function with no session, with another user's resource id and with malformed input: expect 401 or redirect, 403 or not found and a validation error.
- Disable JavaScript or call the function directly with `curl`: the guard is not the only line of defence.
- Load the page with two accounts and compare HTML.
- Build for the target and run the production output once before declaring a deployment ready.
- `npm run build` and the repo's tests pass.

## Output

Findings or changes with `file:line`, the check that proves each fix and anything UNSET (hosting target, authorisation rules).
Sources: [sources.md](sources.md).
