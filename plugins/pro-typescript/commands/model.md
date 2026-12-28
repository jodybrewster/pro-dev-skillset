---
description: Tighten TypeScript types and runtime validation - strict compiler settings, discriminated unions, branded types, unknown at boundaries and Zod or Valibot parsing at trust boundaries.
argument-hint: '[the tsconfig, module or handler to tighten, or the contract to share]'
---

Use the `typescript-modelling` skill on `$ARGUMENTS`.

Read the tsconfig chain and the code the arguments point at, then record the type-check baseline before changing a flag.
List the trust boundaries and the `any` and assertion counts.
Ask at most four questions.
Change one concern per step and report the error count after each.
For promises, ESM or shutdown use `/pro-typescript:node`.
For workspace boundaries use `/pro-typescript:monorepo`.
