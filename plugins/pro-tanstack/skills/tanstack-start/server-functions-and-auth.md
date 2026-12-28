# Server functions, execution model and auth

Part of [tanstack-start](SKILL.md).
Facts as documented on 2026-12-28; see [sources.md](sources.md).
Method names were confirmed in the installed `@tanstack/start-client-core` 1.170.42 (`.validator()` exists there); check the installed version because Start APIs move.

## Where code runs

| Code | Runs on |
| --- | --- |
| plain functions, components | server (SSR) and browser |
| route `loader`, `beforeLoad` | server on first load, browser on client navigation |
| `createServerFn` handler | server only; the browser calls it over the network |
| `createServerOnlyFn(fn)` | server; throws if the browser calls it |
| `createClientOnlyFn(fn)`, `<ClientOnly>` | browser; the server renders a fallback |
| `createIsomorphicFn().server().client()` | a different implementation per side |

Consequences:

- Anything imported by a loader can end up in the client bundle.
  Keep database clients and secrets in files only a server function or `createServerOnlyFn` reaches (a `*.server.ts` file by convention).
- Unprefixed environment variables are readable in server code only.
  Variables meant for the browser need the `VITE_` prefix and are public.
  Read env inside the handler per request, not at module scope: edge runtimes inject it per request.
- Use `useHydrated()` or `<ClientOnly>` for code that needs `window`, `localStorage` or the time zone.

## Writing a server function

```tsx
export const archiveInvoice = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ invoiceId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const invoice = await db.invoices.find(data.invoiceId)
    if (!invoice || invoice.tenantId !== context.session.tenantId) throw notFound()
    return db.invoices.archive(invoice.id)
  })
```

Rules:

1. Treat it as a public HTTP endpoint.
   Anyone can send any JSON to it with any cookie, without ever loading your pages.
2. Validate with a schema (Zod, Valibot or any parser), not a TypeScript annotation.
   A type annotation is erased at runtime.
   Validate on the server even when the client form validated.
3. Authenticate inside the handler or in middleware: load the session from the cookie.
4. Authorise against the resource: a valid UUID is well formed, not permitted.
   Compare the resource's owner or tenant with the session.
5. Take identity (`userId`, `tenantId`, `role`) from the session.
   Context sent from the client with `sendContext` is client input too and needs the same validation and access check.
6. Use `GET` for reads and `POST` for writes.
   Keep a mutation off `GET` so a link or an image tag cannot trigger it.
7. Return only the fields the caller may see, never the whole database row.
8. Throw `redirect()` or `notFound()` for flow control and a plain error for the rest.
   Do not leak stack traces, SQL or other tenants' ids in messages.
9. Set cache headers: `private` or `no-store` when the response depends on the caller and `public` only for data that is identical for everyone.

## Same-origin protection

Server functions are same-origin RPC endpoints.
Start ships `createCsrfMiddleware()`, installed automatically when the app has no `src/start.ts`.
If the app defines `src/start.ts`, add it to `requestMiddleware` explicitly.
Public or cross-origin APIs belong in server routes with their own auth, rate limits and CORS.

## Auth boundaries

- The data boundary is the security boundary: every server function and server route that touches private data authorises its own request.
- `beforeLoad` and layout-route guards decide what the person sees and where they are redirected.
  They are UX and they run in the browser during navigation.
- Session storage: an HTTP-only, `secure`, `sameSite` cookie holding an opaque id the server looks up is the documented default and is easy to revoke.
  Set cookies with `setCookie`, not by overwriting `Set-Cookie`, which drops others.
- Prefer a managed provider over rolling your own.
  If you roll your own: rotate the session on login, rate limit credential endpoints, avoid user enumeration in reset flows and use state plus PKCE for OAuth.
- On sign-out clear the session cookie, remove the Query cache ([../tanstack-query/query-keys-and-cache.md](../tanstack-query/query-keys-and-cache.md)) and invalidate router context.

## Checks

For each function:

1. Call with no cookie: 401 or redirect.
2. Call as user A with user B's resource id: 403 or not found.
3. Call with a wrong type and an oversized string: a validation error, not a 500.
4. Search the function body for `data.userId`, `data.tenantId` and `data.role`.
5. Read the response for fields the caller should not see.
