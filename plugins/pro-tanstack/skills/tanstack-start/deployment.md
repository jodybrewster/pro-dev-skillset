# Deployment

Part of [tanstack-start](SKILL.md).
Facts as documented on 2026-12-28; see [sources.md](sources.md).
Hosting guides change often.
Read the current hosting page and the target's own documentation before giving steps.
This note does not state prices, limits or service levels.

## Choose the target from constraints

Ask or read, then mark UNSET anything missing:

1. Where does the organisation already deploy and who operates it?
2. Does the app need long-lived connections, a persistent filesystem or native modules (a server runtime) or can it run in short-lived or edge workers?
3. Which database, queue and secrets store does it use and are they reachable from the target?
4. Must pages be personalised on every request, or can some be prerendered?
5. Data residency and compliance needs (check current documentation of the provider; do not assume).

Targets listed in the Start hosting guide as of 2026-12-28: Cloudflare Workers, Netlify, Railway, Nitro (a layer that reaches many hosts), Vercel (through Nitro), a Node.js server or Docker, Bun and Appwrite Sites.
The guide names Cloudflare and Netlify as official hosting partners; that is a statement of the project, not a recommendation of fit.

## Common shape

- The Vite plugin `tanstackStart()` builds both server and client output.
- Node or Docker: build, then run the server entry the build produces.
  Pin the Node version in the image and in CI.
- Nitro: install `nitro`, add the `nitro/vite` plugin and pick the preset for the host.
  The guide marks that plugin as under active development, so pin a version and test the production output.
- Workers and other edge runtimes: no filesystem and a different set of Node APIs.
  Environment variables arrive per request, so read them inside handlers.
  A Vite build that succeeds can still fail to deploy; follow the troubleshooting section for the target.
- Prerender: the `prerender` option writes static HTML at build time for routes that do not vary per request.

## Environment and secrets

- Server code reads unprefixed variables; browser code sees only `VITE_`-prefixed variables, which are public.
- Never prefix a secret with `VITE_`.
- Set secrets in the host's secret store, not in the repo or the image layers.
- Read env per request in handlers, not at module scope.

## Caching and CDNs

- Personalised HTML and server function responses: `Cache-Control: private` or `no-store`.
  `public` caches one reader's response and replays it to the next.
- Add `Vary` where a shared cache must key on cookie or authorisation.
- Verify the final response headers after the host and CDN have touched them, with `curl -I` against the deployed URL.

## Release checks

1. `npm run build` passes and the production output starts locally.
2. Two accounts load the same page and each sees only their own data.
3. Server functions reject calls with no cookie.
4. Health and error pages work; errors do not reveal stack traces.
5. A rollback path exists: the previous build or image is kept and the person knows how to redeploy it.
6. Logs and alerts exist for server function failures.
   Targets are UNSET unless the person gave them.

For the go or no-go decision and a rollback plan use `/pro-ship:ship`.
