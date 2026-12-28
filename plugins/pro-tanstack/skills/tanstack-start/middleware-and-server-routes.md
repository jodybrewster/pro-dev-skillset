# Middleware, server routes and the request pipeline

Part of [tanstack-start](SKILL.md).
Facts as documented on 2026-12-28 in the Start middleware and server function guides; see [sources.md](sources.md).
Server function basics and auth boundaries are in [server-functions-and-auth.md](server-functions-and-auth.md).

## Two kinds of middleware

| | Request middleware | Server function middleware |
| --- | --- | --- |
| Scope | every server request: SSR, server routes and server functions | server functions only |
| Hooks | `.server()` | `.client()` and `.server()` |
| Input validation | no | yes, through `.validator()` |
| Can depend on | request middleware | request and function middleware |

Request middleware cannot depend on function middleware, so put what both need (logging, session loading, CSRF) in request middleware and what only server functions need (input shaping, client-side hooks) in function middleware.

## Order and registration

- Middleware runs dependency first.
  Global middleware from `src/start.ts` (`createStart` with `requestMiddleware` and `functionMiddleware`) runs before middleware attached to one server function.
- The `src/start.ts` file is absent from the default template; without it the default CSRF middleware for server functions applies and once you create the file you must add the CSRF middleware yourself.
  Check the guide for the current default before relying on it.
- Each `.server()` handler must call `next()` to continue the chain.
  Not calling it short-circuits the request; call it exactly once.
- Work done after `await next()` sees the result, so timing, logging and error mapping belong there.

## Context is a trust boundary

- Context set in server middleware is trusted: it came from your code.
- Client context is not sent by default.
  Anything passed through `sendContext` from client middleware arrives merged into the server context and is attacker-controlled input.
  Validate it with a schema before use and never read the user, tenant or role from it.
- Derive the session from the cookie and a server-side lookup in an auth middleware, then attach `user` and `tenantId` to context.
  Downstream handlers read only that.
- Server context sent back to the client through `sendContext` is serialised into the response; do not put secrets in it.

## A pipeline that holds

1. Request middleware: request id and logging, then CSRF for server functions, then reading the session cookie into context (no decisions yet).
2. Validate: a schema on every function that takes input (see [server-functions-and-auth.md](server-functions-and-auth.md)).
   A middleware's `.validator()` reshapes the data before that middleware runs, so put the schema there when it must run ahead of authentication.
   Confirm the order with the end-to-end test below.
3. Authenticate: function middleware per concern, `requireUser`, then `requireRole('billing')`.
4. Authorise: the handler checks the loaded resource, not only the role.

The order is validate, then authenticate, then authorise, as in [SKILL.md](SKILL.md).
Validation comes first so malformed input never reaches a lookup.
It returns one generic rejection so a caller with no session learns nothing about the schema beyond that.

## Server routes

Server routes are HTTP endpoints defined beside file routes for webhooks, file downloads, OAuth callbacks and anything a non-Start client calls.

- Use a server function for calls from your own UI and a server route for outside callers or non-JSON responses.
- A webhook route verifies the signature over the raw body before parsing, ignores replays with a stored event id and returns quickly.
- Server routes are not covered by server-function validators, so validate input in the handler and apply the same auth middleware.
- Do not return `Cache-Control: public` for anything that reads a cookie or header.

## Errors and redirects

- Throw `redirect()` and `notFound()` from server functions and middleware; Start handles them when the function is called from route lifecycles or through the server function hook.
- Map unexpected errors to a safe message in one outer middleware and log the detail with the request id.
  Do not return stack traces.
- A thrown `Response` rejects the call and the caller receives its body and headers.

## Testing the pipeline

- Unit test each middleware with a fake `next`.
- Integration test one server function end to end: no cookie gives the unauthenticated result, a valid cookie for tenant A reading tenant B's id is rejected, an invalid body is rejected before any database call.
- Send two concurrent requests with different cookies and confirm each gets its own data.

## Failure modes

- Reading `userId` from `sendContext` or from the input.
- Registering global middleware in a file the build does not load (`src/start.ts` location and name matter).
- Forgetting `next()` so a request hangs.
- Doing authorisation in a route `beforeLoad` only; a direct server function call skips it.
- Module-scope state in middleware shared across requests.

## Checks

1. Call each server function with no cookie, a wrong-tenant id and an invalid body and read the three results.
2. Log the middleware order for one request and compare with the plan.
3. Grep for `sendContext` and confirm each use is validated server side.
