# API and event design

Use this for resource contracts, event contracts and their evolution.
Names are fictional.

## Principles

- Contract first: write the schema before the handler.
- Hyrum's law: every observable behaviour, including ordering, timing and error text, becomes a contract once consumers depend on it.
  Expose only what you intend to keep.
- Prefer addition over modification.
  Add optional fields.
  Do not change a field's type or meaning.
- One error shape everywhere, with a stable machine code.
- Validate at the boundary and trust typed values inside.

## Resource contracts

| Concern | Rule |
| --- | --- |
| Unsafe writes | Accept an `Idempotency-Key` header and document its window |
| Partial update | Say whether PATCH is merge or replace |
| Pagination | Cursor, not offset, for data that changes |
| Errors | `{ "error": { "code": "order_closed", "message": "...", "details": {} } }` |
| Concurrency | `ETag` plus `If-Match` or a `version` field, reject stale writes with 409 |
| Long work | Return 202 with a status resource, not a held connection |

## Event contracts

An event states a fact that happened, in the past tense: `order.paid`.
A command asks for work: `payment.requested`.
Keep the two apart.

Envelope:

```json
{
  "id": "evt_01",
  "type": "order.paid",
  "version": 2,
  "occurred_at": "2026-01-05T10:00:00Z",
  "correlation_id": "c_88",
  "key": "order_42",
  "data": {}
}
```

- `id` is unique per event and is what consumers dedupe on.
- `key` decides partition and ordering.
- Carry enough data that consumers need not call back, or only an id when the data is sensitive or large.
  State which one you chose.

## Compatibility rules

| Change | Compatible? |
| --- | --- |
| Add an optional field | Yes |
| Add an enum value | Only if consumers are told to tolerate unknown values |
| Remove a field | No |
| Rename a field | No, add the new one and keep the old |
| Narrow a type | No |
| Tighten validation | No for requests, yes for responses only if values already conform |
| Change meaning with the same shape | No. This is the hardest to detect |

Rules for consumers: ignore unknown fields and tolerate unknown enum values.

## Versioning

| Style | Use when | Cost |
| --- | --- | --- |
| No version, additive only | Few known consumers, you control the release | Discipline |
| Version in the path or type | Breaking change is unavoidable | Two versions to run |
| Dual publish | Event schema must break | Double traffic until cutover |

Deprecation steps: announce, emit a deprecation signal, measure remaining callers, remove after the last one moves.
Do not remove on a date alone.
Measure consumers first.

## Schema evolution for stored events

1. Add the new field as optional with a default.
2. Deploy writers.
3. Deploy readers that use it.
4. Make it required only if no old record can still arrive.

Check compatibility mechanically with a schema registry or a contract test in CI.
See [fitness-checks.md](fitness-checks.md).

Adapted from agent-skills (skills/api-and-interface-design/SKILL.md at 702dac3: Hyrum's law, contract first, addition over modification), MIT, Copyright (c) 2025 Addy Osmani.
