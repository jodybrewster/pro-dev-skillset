# Runtime validation at trust boundaries

TypeScript checks the code you wrote, not the bytes that arrive.
A value is trusted only after something at runtime has looked at it.

## Parse, do not validate

A validator answers yes or no and leaves the caller holding the old type.
A parser returns a new, more precise value or an error.
After a parse the rest of the program never re-checks.

```ts
import { z } from "zod";

const OrderInput = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(1000),
});
type OrderInput = z.infer<typeof OrderInput>;

export async function createOrder(req: Request): Promise<Response> {
  const parsed = OrderInput.safeParse(await req.json());
  if (!parsed.success) {
    return Response.json({ error: "invalid_order" }, { status: 400 });
  }
  return place(parsed.data); // parsed.data is OrderInput
}
```

The type is inferred from the schema, so the checked shape and the static type cannot drift.
Never write `type Order = {...}` by hand beside a schema.

## Where the boundaries are

- HTTP: body, query, params, headers and cookies.
- Queues, webhooks and scheduled jobs: the message body, even from your own system, because producers deploy on their own schedule.
- `process.env`: parse once at startup into a typed config and fail fast; see [operations.md](../node-runtime/operations.md).
- Responses from other services and from `fetch`.
- Browser storage, URL parameters and `postMessage`.
- Files and database JSON columns.
- LLM output, which is untrusted text even when it asked for JSON.

## Zod or Valibot

Both parse and infer types; choose by constraint and keep one per repo.

- Zod has the larger ecosystem: form, OpenAPI and tRPC integrations are common.
- Valibot is modular, so a client bundle pays only for the functions it imports; consider it where bundle size matters.
- The APIs differ (method chaining against functions passed to `pipe`), so a schema written for one does not port by search and replace.
- Check each library's current documentation for the version in `package.json`; major versions change error shapes and helpers.

## Rules for schemas

1. Parse at the outermost layer and pass the typed result inward.
2. Decide unknown-key handling on purpose: reject for strict contracts, strip when clients may send extras, pass through only with a reason.
3. Refine with constraints that matter to the business: lengths, ranges, enums, formats.
   An unbounded string or array is a denial of service waiting.
4. Do not coerce silently.
   Coercing a form field to a number is fine at a form boundary; coercing null to 0 hides a defect.
5. Return a stable error shape that names the field and never echoes secrets or the full input.
6. Never parse in the client only; the server parses again because the client is not trusted.
7. Keep schemas free of side effects and database calls; existence checks belong in the handler.

## Shared contracts between client and server

- Put the schemas and inferred types in one module both sides import (a shared package in a monorepo; see `typescript-monorepo`).
- The server parses requests and the client parses responses when the server deploys separately, so a rollout skew becomes an error message and not a crash.
- Version breaking changes by adding fields first, accepting both for a window, then removing.
- A generated client from an OpenAPI document gives the types but not the runtime check; add a parse or generate validators.
- Do not export database row types as the API response; map to a response schema so a new column does not leak.

## Security notes

- A parse proves shape, not permission.
  Authorisation checks run on the server for every request regardless of what the UI hid.
- Tenant and user ids come from the verified session, never from a field the client sends.
- Validation errors can leak internals; return a code and the field path, log detail server-side.
- For deeper analysis of a boundary hand over to `security-architect`.

## Testing

- One test per schema with a valid value, each rule's boundary value and a hostile value (wrong type, huge input, deep nesting).
- A test that the handler returns 400 and does not call the service on bad input.
- A type test, for example `expectTypeOf` or an assignment that must not compile, that the inferred type is what callers expect.
