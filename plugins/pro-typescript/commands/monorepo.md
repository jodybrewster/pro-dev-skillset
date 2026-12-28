---
description: Design or repair package boundaries in a pnpm, npm, Turborepo or Nx TypeScript monorepo - dependency direction, project references, internal versus published packages, shared config and versioning.
argument-hint: '[the workspace, the package or the import that crosses a boundary]'
---

Use the `typescript-monorepo` skill on `$ARGUMENTS`.

Build the real dependency graph first, including relative imports that bypass `package.json`.
Name each package's kind and owner and state the allowed edges.
Ask at most four questions.
Fix cycles and app-to-app imports before tuning builds.
For types and validation use `/pro-typescript:model`.
For a single package's runtime behaviour use `/pro-typescript:node`.
