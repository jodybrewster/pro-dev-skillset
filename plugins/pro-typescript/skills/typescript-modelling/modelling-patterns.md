# Modelling patterns

## Discriminated unions for states

A record whose fields are only valid together is a union.
Optional fields hide the rules.

```ts
// weak: status "failed" with no error, status "paid" with no paidAt
type WeakCharge = { status: string; paidAt?: Date; error?: string };

type Charge =
  | { status: "pending" }
  | { status: "paid"; paidAt: Date }
  | { status: "failed"; error: string };
```

Narrowing on `status` gives each branch exactly its fields.
Use a string literal tag, not a boolean, so a third state can be added.

## Exhaustiveness with never

```ts
function assertNever(x: never): never {
  throw new Error(`unhandled variant: ${JSON.stringify(x)}`);
}

function label(c: Charge): string {
  switch (c.status) {
    case "pending": return "Waiting";
    case "paid": return "Paid";
    case "failed": return "Failed";
    default: return assertNever(c);
  }
}
```

Adding a `refunded` state now fails to compile in every switch.
A default branch that returns a harmless value defeats the check.

## Branded types

```ts
type Brand<T, B extends string> = T & { readonly __brand: B };
type TenantId = Brand<string, "TenantId">;
type UserId = Brand<string, "UserId">;
```

A function taking `TenantId` rejects a `UserId`.
Create brands in one place, either a parser that checks the shape or a constructor with a single documented assertion.
Use them for identifiers and units whose mixing is a bug: tenant ids, money in minor units, validated email addresses, cache keys.
Do not brand every string.

## unknown at the boundary

`unknown` forces a check before use, `any` switches checking off.
Type caught errors, parsed JSON, message bodies and third-party responses as `unknown`.
Convert with a schema parse ([runtime-validation.md](runtime-validation.md)) or a narrow guard.

```ts
function toMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
```

A function that must accept anything and return the same thing uses a generic, not `any`.

## satisfies

`satisfies` checks that a value fits a type and keeps the narrower inferred type.

```ts
const routes = {
  home: "/",
  order: "/orders/:id",
} satisfies Record<string, `/${string}`>;
// routes.order keeps the literal type "/orders/:id"
```

Use it for config objects, lookup tables and route maps.
An annotation widens the type and loses the keys; an assertion skips the check.

## Assertions and any

An `as` assertion is a promise the compiler cannot verify.
Legitimate uses are narrow: a brand constructor, a test double, a DOM lookup after a null check.
Each one gets a comment naming the proof.
Replace the rest:

| Smell | Replacement |
| --- | --- |
| `JSON.parse(s) as Order` | `OrderSchema.parse(JSON.parse(s))` |
| `x as any` to reach a property | a type guard or a wider interface that is true |
| `obj as unknown as T` | fix the type that is wrong |
| `value!` | an explicit check that throws or returns early |
| `Object.keys(o) as (keyof T)[]` | a typed helper once, used everywhere, with a comment on the unsoundness |

## Type design checks

- A type that needs three comments to explain which fields go together should be a union.
- Prefer `readonly` arrays and properties for data that crosses module lines.
- Prefer `interface` for object shapes that are extended and `type` for unions and computed types; consistency matters more than the rule.
- Avoid enums in new code that must run under type-stripping runtimes, which cannot transform them; a `const` object with `as const` and a derived union is portable.
- Make invalid input unrepresentable in signatures: a non-empty array type `[T, ...T[]]` beats a runtime length check.
- A mutation queue entry needs an idempotency key and an expected version in its type, so a replay cannot be written without them; the fixture `tests/fixtures/order-service/src/mobile/syncQueue.ts` has `value: unknown` and neither.
