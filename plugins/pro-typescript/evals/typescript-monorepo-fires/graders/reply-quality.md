---
type: llm
focus: reply
---

The scaffold's `apps/admin/src/orderTable.ts` imports `../../storefront/src/lib/priceFormat.js`, a relative import into another app that also pulls the storefront's server-only cookie module.

PASS only if the reply:
- identifies the cross-app relative import as the cause and says apps must not depend on each other;
- recommends moving the shared code into a library package (for example `packages/pricing` or a new one) with a declared public entry point or `exports` and adding `workspace:*` dependencies;
- notes that the moved code must not carry the server-only dependency (the cookie and session lookup) into the shared package;
- recommends a mechanical check (a lint boundary rule, an exports map, or a dependency graph check in CI) so the rule is enforced;
- gives a way to verify, such as building admin with the storefront source removed or a clean build in graph order.

FAIL if the reply only adds the storefront as a dependency of admin, or proposes a catch-all `shared` or `utils` package that depends on both apps.
