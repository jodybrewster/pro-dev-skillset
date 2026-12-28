---
name: tanstack-choose
description: Use to decide which TanStack library fits a problem and when to use none - "should I use TanStack Query or Router loaders", "do I need TanStack Start", "TanStack Table or a plain table", "is TanStack DB ready", "which TanStack library for X", "Query vs SWR", "add TanStack to my Next.js app". Gives one recommendation with the reason and the case for not adding a library. Not for implementing Query (tanstack-query), Start or Router work (tanstack-start), loading shipped skills (tanstack-intent-bridge) or Next.js App Router data fetching (next-best-practices in pro-nextjs).
---

# tanstack-choose

The TanStack libraries are independent: each one solves one problem and none requires the others.
This skill picks one for a stated problem and says when to add nothing.
Versions and status as documented or published on 2026-12-28; check current documentation before relying on them.

## When to use and when to stay quiet

Use it when someone is adding a data, routing, form, table or list library to a project or comparing options.
Stay quiet once the choice is made, for a one-line API question or for a CSS change.
After choosing, hand off: Query to `tanstack-query`, Start and Router to `tanstack-start`.

## Evidence collection

Read `package.json`, the framework config and how data is fetched today.
Ask at most four questions: the framework in use, whether the server renders pages, what already holds server data (Next.js cache, Apollo, SWR, hand-written hooks) and the size of the problem (rows, fields, users).

## Decision table

| Problem | Library | Use it when | Do not add it when |
| --- | --- | --- | --- |
| Server data in a React client: caching, refetching, mutations | Query | several components share fetched data, you need background refresh, invalidation or optimistic writes | the framework already caches and revalidates your data and you have little client mutation (a Next.js App Router app reading in Server Components), or one fetch on a static page |
| Typed client routing with validated search params | Router | an SPA or a Vite app needs nested routes, typed links and URL state | a framework already routes the app, such as Next.js or Astro |
| Full-stack React app: SSR, server functions, deployment | Start | a new Vite-based React app wants typed server functions and its own routing | the app is on Next.js and works, or the site is mostly static content |
| Forms with cross-field or async validation, arrays | Form | the form logic is the hard part | a login or contact form with two fields |
| Headless tables with sorting, filtering, grouping | Table | the grid has real state needs and you own the markup | a static table of a dozen rows, or a ready-made data grid component already fits |
| Long lists or grids | Virtual | measured rendering cost from thousands of nodes | a short list of simple rows, or pagination solves it |
| Client store over API data with live queries | DB | you want normalised collections and local queries and accept a young API | the app is stable on Query, because the docs describe a 1.0 release candidate in 2026-12 |

## Decision criteria

- Count what the project already owns: a second cache or router is a cost.
- Next.js App Router apps own routing and their data layer.
  Query is still reasonable for client-driven screens with mutations; Router and Start are not additions there.
- A static Astro site needs none of these for content.
  A client island with live data can use Query.
- Vue, Svelte and Solid have framework packages for most of these libraries, so check the package names before saying a library is React only.
- Start is the choice for a new full-stack React app on Vite, not a drop-in for an existing Next.js app: the `@tanstack/react-start` package ships a `migrate-from-nextjs` skill, which describes a project and not a switch.
- Prefer the smallest option: native `fetch` in a Server Component, a CSS grid or plain pagination come before a library.

## Worked example

Fictional app Brightfold is a Next.js App Router marketing site with one dashboard page.
The team asks for TanStack Router, Query and Table.
Recommendation: Router no, the framework routes.
Query only for the dashboard, since it polls and has mutations and read [../tanstack-query/ssr-and-hydration.md](../tanstack-query/ssr-and-hydration.md) for hydration.
Table only if the dashboard table needs column state; a plain table first.
Start no.

## Difficult case

A Vite SPA wants SSR "later".
Choosing Router alone now keeps the migration to Start small, because Start is built on Router.
The cost: server functions, auth boundaries and deployment become new work then, so write nothing in loaders that assumes the browser only.

## Failure modes to avoid

- Recommending the whole suite because the libraries share a brand.
- Adding Query on top of Next.js `fetch` caching with no client interactivity.
- Choosing Table for a short static table.
- Calling a release candidate stable.
- Treating Router and Next.js as interchangeable.

## Verification

- The recommendation names the problem, the library and the condition that would change it.
- Each rejected library has a one-line reason from the project's facts.

## Output

A short list: choice per problem, reason, what to read next in this plugin and anything UNSET.
Sources: [sources.md](sources.md).
