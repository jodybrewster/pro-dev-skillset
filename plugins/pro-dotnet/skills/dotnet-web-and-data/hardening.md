# ASP.NET Core hardening beyond auth

Depth for [SKILL.md](SKILL.md).
Authentication and authorization are in [authn-authz.md](authn-authz.md).
A full threat model goes to `/pro-security:threat-model`.
This note covers the settings and habits that pass review unnoticed.

## Secrets and configuration

- Secrets come from a secret store or managed identity, not from `appsettings.json`, an image layer or a build argument.
  User secrets are for local development only.
- Layer configuration deliberately: files, environment, secret store, command line.
  Later sources override earlier ones, so a missing production secret can silently fall back to a development value.
- Bind options with `ValidateDataAnnotations().ValidateOnStart()` so a missing setting fails the start and not the first request.
- Never log a connection string, token or options object that holds one.

## Data Protection

- ASP.NET Core uses a key ring to protect auth cookies, antiforgery tokens and other payloads.
  The default stores keys on local disk, so several instances or a redeploy invalidate cookies or break decryption.
- Persist keys to shared storage (a blob container, a database, a key-vault-protected store) and set one application name for all instances.
- Keys rotate; do not delete old ones while data protected by them lives.
- A symptom of a broken key ring is users logged out at each deploy or only on some instances.

## Request-level controls

| Control | Decide |
| --- | --- |
| CORS | Name origins; never combine wildcard origins with credentials; keep CORS before auth |
| Antiforgery | Required for cookie-authenticated unsafe methods; not for token-only APIs |
| Cookies | `Secure`, `HttpOnly`, an explicit `SameSite`, short lifetime for sensitive apps |
| Headers | HSTS, content type options, a CSP for any HTML; check what the proxy already adds |
| Forwarded headers | Trust only known proxies; an open forwarded-headers config lets a caller spoof client IP and scheme |
| Request size | Cap body and form sizes; files stream to storage, not to memory |

## Input and output handling

- Bind to a dedicated request type, not an entity: mass assignment sets fields the caller should not control.
- Validate at the edge and parse into types; reject unknown enum values rather than coercing them.
- Do not deserialise polymorphic JSON or use `BinaryFormatter`-style formats on untrusted data.
  If polymorphism is needed, register an allow list of types.
- SQL: parameters always; dynamic identifiers from an allow list.
  `FromSqlRaw` with interpolated values is injection; use `FromSqlInterpolated` or parameters.
- Redirects: validate a return URL against a local-only rule.
- Outbound calls built from user input (webhooks, image fetch, URL preview) are server-side request forgery targets.
  Resolve and check the address against an allow list, block link-local and internal ranges and disable redirects or re-check each hop.
- Return problem details without stack traces; keep detail in logs.

## File and process handling

- Treat an uploaded file name as hostile: generate your own storage name.
- Check content type by content, not by extension or the header the client sent.
- Never pass user input to `Process.Start` arguments or a shell.

## Dependencies

- `dotnet list package --vulnerable --include-transitive` in CI, with a named owner for the results.
- Lock restore with `packages.lock.json` or central package management so a build is reproducible.
- Review new packages for maintainer and licence before adding them.

## Checks

1. Start the app with a missing required setting and see it fail at start.
2. Run two instances, sign in on one and use the cookie on the other.
3. Send a cross-origin request from an unlisted origin with credentials and read the response.
4. Send a forged `X-Forwarded-For` from outside the proxy and see it ignored.
5. Post an extra property to an endpoint and confirm it is not bound.
6. Submit an internal address to any URL-fetching feature and see it refused.
