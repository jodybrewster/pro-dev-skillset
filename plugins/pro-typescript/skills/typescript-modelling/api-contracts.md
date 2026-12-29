# API contracts, drift and compatibility

Depth for [SKILL.md](SKILL.md).
Parsing at a boundary is in [runtime-validation.md](runtime-validation.md).
Service design and idempotency belong to `/pro-architecture:technical`.
This note covers the contract between a TypeScript client and server and how it stays true.

## Choose the source of truth

| Approach | Source of truth | Fits | Cost |
| --- | --- | --- | --- |
| Schema in code, types inferred, OpenAPI generated | the Zod or Valibot schemas | one TypeScript team owning both sides | non-TypeScript consumers depend on a generated document you must keep accurate |
| OpenAPI first, types and clients generated | the OpenAPI document | several consumers or languages, public APIs | codegen output to manage; the document needs review as code |
| End-to-end typed RPC (tRPC style) | the server router types | one repo, TypeScript on both sides, internal API | no stable public contract; versioning and non-TypeScript clients are hard |
| Shared types package only | a package of interfaces | tiny systems | nothing checks the wire; drift is silent |

State the constraint that decides: who consumes the API, whether the client and server deploy together and whether the contract is public.
A shared types package with no runtime check is the weakest option and the most common.

## What the type cannot say

- JSON has no `Date`, `bigint`, `undefined`, `Map` or `NaN`; the wire form of each needs a decision (ISO string, string-encoded number, omitted field).
- `number` loses integers above 2^53; IDs and money need strings or a decimal type.
- A response type says what the server intends, not what an older deployed server sends.
  Clients that cannot assume the latest server need runtime validation of responses at least in development and tests.
- Optional versus nullable versus absent are three states; choose one per field and keep it.

## Keeping it true

1. One place to change: schema or document, then regenerate; never edit generated output by hand.
2. Regeneration in CI with a diff check: if generated files differ from committed ones the build fails.
3. Validate requests at the server edge with the same schema that produces the types.
4. In tests, validate responses from the real handlers against the published contract so the document cannot drift from behaviour.
5. Breaking-change detection on the OpenAPI document in CI with a diff tool, reviewed as a release note.

## What counts as breaking

| Change | What breaks |
| --- | --- |
| Remove or rename a response field | clients that read it |
| Add a required request field | old clients, which do not send it and get rejected |
| Make an optional request field required | old clients that omit it |
| Add a response field | usually nothing, unless clients validate strictly |
| Add an enum value in a response | clients with exhaustive switches |
| Narrow a type (number to integer, shorter max length) in a request | old clients that send values the server now rejects |
| Change an error code or status | clients that branch on it |

Make clients tolerant (ignore unknown fields, a default branch for unknown enum values) and servers strict about what they accept.
When a change is breaking, version the endpoint or the field, run both for a stated period and track the old version's traffic before removing it.

## Consumer contract tests

When several teams consume an API, a provider-side check against consumer expectations (a pact-style test) catches a break before deploy.
It costs setup and coordination, so use it where consumers are separate teams, not inside one repo where a shared schema and type-check already prove it.

## Errors

One error shape for the whole API (an RFC 9457 problem details body is a good default) and typed error codes the client can switch on.
Do not let a client parse a message string.

## Failure modes

- Types generated from the schema but a handler returns something the schema does not describe.
- `z.coerce` used on request bodies that hides a client bug as a silent conversion.
- A pagination or sorting change shipped as non-breaking and breaking every cached client.
- Public enum values added without telling consumers.

## Checks

1. Regenerate and see no diff.
2. Send a request with an unknown field, a missing required field and a wrong type and read the status and body.
3. Run old client against new server and new client against old server for the release pair.
4. Run the OpenAPI diff on the pull request and read its breaking list.
