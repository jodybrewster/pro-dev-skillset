---
name: typescript-modelling
description: Use to model data and contracts in TypeScript so the compiler catches mistakes - "tsconfig strict", "strict mode", "noUncheckedIndexedAccess", "discriminated union", "branded type", "exhaustive switch never", "unknown vs any", "as assertion", "satisfies", "Zod schema", "Valibot", "parse don't validate", "validate request body", "shared API types between client and server", "z.infer", "migrate a large codebase to strict", "OpenAPI client drift", "slow tsc type checking". Covers compiler settings, type design and runtime validation at trust boundaries. Not for Node service behaviour such as promises, streams, ESM packaging or shutdown (node-runtime), workspace and package boundaries (typescript-monorepo), Next.js or Astro routing and rendering (pro-nextjs, pro-astro), Prisma or Drizzle schemas (pro-data), a one-line type question or a CSS change.
---

# TypeScript modelling

## Overview

TypeScript types vanish at runtime.
The compiler can only protect what the types describe truthfully, so the work is to make illegal states unrepresentable inside the program and to check the data that comes from outside before it gets a type.
This skill covers three layers: the compiler settings that stop the type system from lying, the type shapes that carry a domain and the runtime validation at every trust boundary.

## When to use

- A tsconfig is being created, tightened or migrated to strict.
- A type is a bag of optional fields, a string that means several things or a function that returns `any`.
- A handler reads `req.body`, a queue message, an environment variable, a `JSON.parse` result or a third-party response.
- Client and server share a contract and drift apart.
- A review flags `as`, `any` or a non-null assertion.

## When to stay quiet

A one-line "what does `Partial` do" question needs a direct answer and nothing else.
A CSS change, a Python question or a Next.js caching question belongs elsewhere: `pro-nextjs` owns App Router behaviour and `pro-astro` owns Astro.
Promises, event loop, ESM and shutdown are `node-runtime`.
Package boundaries are `typescript-monorepo`.
ORM schema design is `pro-data`.
General review of a diff is `pro-quality`; a TypeScript-specific read goes to the `typescript-reviewer` agent.

## Evidence collection

1. Read every `tsconfig*.json` and the `extends` chain, then the `package.json` `type`, `engines` and scripts.
   Note the TypeScript version, because some flags need a minimum.
2. Run the type check the repo already uses and record the baseline error count before changing a flag.
3. Search for trust boundaries: `req.body`, `req.query`, `JSON.parse`, `process.env`, `fetch(`, `.json()`, queue and webhook handlers, `localStorage`.
4. Count escape hatches: `as any`, `as unknown as`, `@ts-ignore`, `@ts-expect-error`, `!` and `: any`.
   Use the counts as a baseline to shrink, never as a target to hit in one commit.
5. Ask at most four questions, only what files cannot answer: whether the validation library is already chosen, whether the contract is shared with another team, the lowest supported Node or browser and whether a strict migration may land in steps.

## Procedure

1. Compiler first.
   Apply [strict-config.md](strict-config.md): `strict` plus the flags it leaves out, one flag per commit when the error count is large.
2. Mark the boundaries.
   Every value that crosses one starts as `unknown` and becomes a domain type only through a parse ([runtime-validation.md](runtime-validation.md)).
3. Model the domain with the patterns in [modelling-patterns.md](modelling-patterns.md): discriminated unions for states, branded types for identifiers that must not mix, `satisfies` for config and lookup tables, `never` to force exhaustiveness.
4. Derive types from schemas and not the reverse, so the checked shape and the static type cannot drift.
5. Replace each assertion with a parse, a guard or a better type.
   Keep an assertion only where the compiler cannot know a fact the code has already proven and put a comment on that line saying which check proves it.
6. Share the contract once: the schema lives in one module that client and server both import and the response is parsed on the client too when the server is not in the same deploy.

## Decision criteria

- Prefer a parse that returns a typed value or a typed error over a guard that returns a boolean, because the guard cannot be forgotten at the call site.
- Prefer a union of states over optional fields that are only valid together.
- A brand is worth it when mixing two values causes a security or data bug (tenant id and user id, cents and dollars), not for every string.
- A flag that produces hundreds of errors goes in with a file-by-file plan, not with a revert.
- Validation cost belongs at the edge of the process, not inside hot loops.

## Worked example

Fictional service Larkspur Orders has a price cache that builds its key from the product id alone.
Two tenants asking for the same product share an entry.
The cache key is a plain `string`, so the compiler cannot tell a product id from a composite key.

The modelling fix gives the key its own type that only one function can build:

```ts
type TenantId = string & { readonly __brand: "TenantId" };
type CacheKey = string & { readonly __brand: "CacheKey" };

export const priceKey = (t: TenantId, productId: string): CacheKey =>
  `${t}:${productId}` as CacheKey;
```

The cache map is typed `Map<CacheKey, Entry>`, so a bare `productId` no longer compiles.
The single `as CacheKey` is the one allowed assertion and the function body is the proof.
The tenant id comes from the verified session and is parsed once at the request edge, never from the payload.
A test requests the same product for two tenants and asserts different prices.

## Difficult case

A legacy API returns the same field as a number, a numeric string or null depending on the endpoint version.
A schema with `z.coerce.number()` would hide the inconsistency and turn null into 0.
Model it as a union of the three shapes, parse each explicitly and normalise to one domain type at the boundary.
Log the variant seen so the team can retire the old ones.

## Deeper references

- Migrating a large codebase to strict settings with a ratchet and an error budget: [strictness-migration.md](strictness-migration.md).
- Generic API design, inference control, type tests and slow type checking: [advanced-types-and-type-performance.md](advanced-types-and-type-performance.md).
- Choosing the source of truth for a client and server contract, drift checks and what counts as breaking: [api-contracts.md](api-contracts.md).

## Failure modes to avoid

- `strict: true` added and then hundreds of `as any` to silence it.
- A type declared by hand next to a schema that checks something different.
- `JSON.parse(body) as Order` and any cast from a network value to a domain type.
- Branded types applied everywhere until nobody can construct a value.
- Validating in the client only and trusting the result on the server.
- `z.object` schemas that strip unknown keys silently when the contract should reject them, or that reject them when a forward compatible client must tolerate them.
- Exhaustiveness checks that use a default branch returning a safe value, so a new variant compiles and misbehaves.

## Verification

- The type check passes with the new flags and the baseline count did not rise elsewhere.
- Every trust boundary found in evidence collection either parses or is listed as accepted with a reason.
- The count of `as any`, `as unknown as` and `@ts-ignore` went down and each remaining one has a comment.
- A test feeds each parser a malformed value and sees a typed failure, not an exception from deeper in the code.
- Adding a variant to a union breaks compilation at every switch that needs updating.

## Output

Report the compiler flags changed with the error count per step, the boundaries now parsed, the types introduced and the assertions removed or kept with reasons.
Send finished changes to the `typescript-reviewer` agent for a fresh read.
Sources checked are in [sources.md](sources.md).
